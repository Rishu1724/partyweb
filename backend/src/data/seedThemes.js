import { Theme } from "../models/firestoreModels.js";
import PropInventory from "../models/PropInventory.js";
import { demoThemes } from "./demoThemes.js";

const legacySeedSlugs = [
  "angels-vs-demons",
  "midnight-masquerade",
  "vampires-ball",
  "murder-mystery",
  "y2k-disco",
  "casino-royale",
  "barbie-vs-ken",
  "mini-met-gala",
  "great-gatsby",
  "glow-in-the-dark",
  "bollywood-retro",
  "secret-society",
  "winter-wonderland",
  "tropical-paradise",
  "mad-hatters-party",
];
const demoSlugs = new Set(demoThemes.map((theme) => theme.slug));
const oldPackageSlugs = {
  THM001: ["angels-vs-demons"],
  THM002: ["midnight-masquerade"],
  THM003: ["murder-mystery"],
  THM004: ["y2k-disco"],
  THM005: ["vampires-ball"],
  THM006: ["casino-royale"],
  THM007: ["barbie-vs-ken"],
  THM008: ["great-gatsby"],
  THM009: ["glow-in-the-dark"],
  THM010: ["bollywood-retro"],
};

function preserveSubdocumentIds(nextItems, currentItems) {
  return nextItems.map((nextItem) => {
    const existing = currentItems.find(
      (item) => item.key === nextItem.key || item.name === nextItem.name,
    );
    return existing ? { ...nextItem, _id: existing._id } : nextItem;
  });
}

export async function seedThemes(themes = demoThemes) {
  const currentSlugs = new Set(themes.map((theme) => theme.slug));
  for (const demoTheme of themes) {
    const existing = await Theme.findOne({
      $or: [
        { themeId: demoTheme.themeId },
        { slug: demoTheme.slug },
        ...(oldPackageSlugs[demoTheme.themeId] || []).map((slug) => ({ slug })),
      ],
    });

    const packages = demoTheme.packages.map((nextPackage) => {
      const current = existing?.packages.find((item) => item.name === nextPackage.name);
      return current ? { ...nextPackage, _id: current._id } : nextPackage;
    });
    const props = preserveSubdocumentIds(demoTheme.props, existing?.props || []);
    let theme;
    if (existing) {
      existing.set({ ...demoTheme, packages, props, isDemo: true });
      await existing.save();
      theme = existing;
    } else {
      theme = await Theme.create({ ...demoTheme, packages, props, isDemo: true });
    }

    for (const prop of theme.props) {
      await PropInventory.updateOne(
        { themeId: theme._id, propKey: prop.key },
        { $setOnInsert: { themeId: theme._id, propKey: prop.key, total: prop.quantity } },
        { upsert: true },
      );
    }
  }

  const legacyThemes = await Theme.find({
    slug: {
      $in: legacySeedSlugs.filter((slug) => !currentSlugs.has(slug) && !demoSlugs.has(slug)),
    },
    themeId: { $exists: false },
  });
  for (const theme of legacyThemes) {
    theme.set({ active: false, isDemo: true });
    await theme.save();
  }
}

import Theme from "../models/Theme.js";

const photo = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1200&q=85`;
const initialThemes = [
  [
    "Angels vs Demons",
    "Fantasy",
    "A playful clash of celestial whites and dramatic crimson for a night with two sides.",
    "photo-1530103862676-de8c9de42e18",
    20,
    3499,
    ["Halo accents", "Red and ivory drapes", "LED candles", "Photo backdrop"],
  ],
  [
    "Midnight Masquerade",
    "Glamour",
    "Moody jewel tones, candlelight and a little mystery after dark.",
    "photo-1519167758481-83f550bb49b3",
    30,
    4999,
    ["Velvet-look backdrop", "Gold table accents", "Masquerade masks", "Warm LED lights"],
  ],
  [
    "Vampire's Ball",
    "Fantasy",
    "A gothic-inspired setup with deep reds, black details and old-world drama.",
    "photo-1514525253161-7a46d19cd819",
    25,
    4299,
    ["Burgundy accents", "Gothic candle props", "Dark floral details", "Photo backdrop"],
  ],
  [
    "Murder Mystery",
    "Glamour",
    "Set the scene for a whodunit with vintage-inspired details and clue-ready tables.",
    "photo-1511795409834-ef04bbd61622",
    20,
    3999,
    ["Vintage table accents", "Clue cards", "Backdrop", "Warm lighting"],
  ],
  [
    "Y2K Disco",
    "Retro",
    "Mirror-ball energy, playful color and a dance-floor-ready photo corner.",
    "photo-1492684223066-81342ee5ff30",
    30,
    3799,
    ["Disco balls", "Metallic backdrop", "Neon accents", "LED party lights"],
  ],
  [
    "Casino Royale",
    "Glamour",
    "A polished casino-night look with card-table details and a touch of gold.",
    "photo-1470229722913-7c0e2dbbafd3",
    30,
    4599,
    ["Playing-card decor", "Gold accents", "Felt table runner", "Photo backdrop"],
  ],
  [
    "Barbie vs Ken",
    "Pop Culture",
    "Pink meets blue in a bright, playful setup built for a friendly face-off.",
    "photo-1530103862676-de8c9de42e18",
    20,
    3699,
    ["Pink and blue backdrop", "Balloon garland", "Themed table props", "Photo props"],
  ],
  [
    "Mini Met Gala",
    "Glamour",
    "Make an entrance with a dramatic red-carpet moment and fashion-forward details.",
    "photo-1502635385003-ee1e6a1a742d",
    25,
    5299,
    ["Red carpet runner", "Statement backdrop", "Rope stanchions", "Photo props"],
  ],
  [
    "Great Gatsby",
    "Vintage",
    "Art deco inspired gold, black and champagne details for a roaring good time.",
    "photo-1519167758481-83f550bb49b3",
    30,
    4999,
    ["Art deco backdrop", "Gold table decor", "Feather accents", "Warm lighting"],
  ],
  [
    "Glow in the Dark",
    "Playful",
    "UV-inspired accents and fluorescent props for a bright-after-dark celebration.",
    "photo-1492684223066-81342ee5ff30",
    25,
    3899,
    ["Neon backdrops", "Glow props", "Fluorescent tableware", "LED lighting"],
  ],
  [
    "Bollywood Retro",
    "Retro",
    "A colorful nod to classic Bollywood with joyful prints and filmi photo props.",
    "photo-1501386761578-eac5c94b800a",
    30,
    4199,
    ["Colorful backdrop", "Filmi photo props", "Marquee accents", "Table decor"],
  ],
  [
    "Secret Society",
    "Fantasy",
    "A mysterious gathering with moody textures, antique-inspired props and secret clues.",
    "photo-1511795409834-ef04bbd61622",
    20,
    4399,
    ["Dark draping", "Vintage props", "Candle-style lights", "Invitation cards"],
  ],
  [
    "Winter Wonderland",
    "Seasonal",
    "Soft whites, silvery details and a little winter magic for your celebration.",
    "photo-1512389142860-9c449e58a543",
    25,
    4499,
    ["Snowflake decor", "White backdrop", "Silver accents", "Warm LED lights"],
  ],
  [
    "Tropical Paradise",
    "Seasonal",
    "Leafy textures, sunny color and island-inspired details for an easygoing party.",
    "photo-1519671482749-fd09be7ccebf",
    30,
    3999,
    ["Tropical leaf backdrop", "Colorful accents", "Table runners", "Photo props"],
  ],
  [
    "Mad Hatter's Party",
    "Fantasy",
    "Whimsical mismatched details and curious little touches for an unexpected gathering.",
    "photo-1492684223066-81342ee5ff30",
    20,
    3799,
    ["Mismatched table props", "Tea-party details", "Whimsical backdrop", "Photo props"],
  ],
];

export async function seedThemes() {
  const count = await Theme.estimatedDocumentCount();
  if (count > 0) return;
  await Theme.insertMany(
    initialThemes.map(
      ([name, category, description, image, capacity, price, includedItems], index) => {
        const coverImage = photo(image);
        return {
          name,
          category,
          description,
          coverImage,
          gallery: [coverImage],
          guestCapacity: capacity,
          featured: index < 3,
          slug: name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/(^-|-$)/g, ""),
          packages: [
            {
              name: "Signature",
              rentalPrice: price,
              securityDeposit: index < 3 ? 500 : 800,
              inventory: 1,
              includedItems,
              durationDays: 1,
              setupAvailable: true,
            },
          ],
        };
      },
    ),
  );
}

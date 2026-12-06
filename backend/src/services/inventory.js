import Inventory from "../models/Inventory.js";
import PropAvailability from "../models/PropAvailability.js";
import PropInventory from "../models/PropInventory.js";
import { getRentalDateKeys } from "../utils/dates.js";

export { getRentalDateKeys };

async function ensurePropSlot(themeId, propKey, dateKey, capacity) {
  try {
    await PropAvailability.updateOne(
      { themeId, propKey, dateKey },
      { $set: { capacity }, $setOnInsert: { themeId, propKey, dateKey, reserved: 0 } },
      { upsert: true },
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
}

export async function reservePackageProps(theme, pkg, dateKeys) {
  const includedKeys = new Set(pkg.includedPropKeys || []);
  const props = theme.props.filter((prop) => includedKeys.has(prop.key));
  const reservedSlots = [];
  const reservations = [];
  const updatedInventory = [];

  try {
    for (const prop of props) {
      await PropInventory.updateOne(
        { themeId: theme._id, propKey: prop.key },
        { $setOnInsert: { themeId: theme._id, propKey: prop.key, total: prop.quantity } },
        { upsert: true },
      );
      const stock = await PropInventory.findOne({ themeId: theme._id, propKey: prop.key }).lean();
      const capacity = Math.max(0, stock.total - stock.damaged - stock.missing - stock.rented);
      const quantity = prop.quantity;
      if (quantity > capacity) {
        const error = new Error(`Not enough "${prop.name}" are available for this package.`);
        error.status = 409;
        throw error;
      }

      for (const dateKey of dateKeys) {
        await ensurePropSlot(theme._id, prop.key, dateKey, capacity);
        const slot = await PropAvailability.findOneAndUpdate(
          {
            themeId: theme._id,
            propKey: prop.key,
            dateKey,
            $expr: { $lte: [{ $add: ["$reserved", quantity] }, "$capacity"] },
          },
          { $inc: { reserved: quantity } },
          { new: true },
        );
        if (!slot) {
          const error = new Error(`Not enough "${prop.name}" are available for ${dateKey}.`);
          error.status = 409;
          throw error;
        }
        reservedSlots.push({ themeId: theme._id, propKey: prop.key, dateKey, quantity });
      }
      reservations.push({ propKey: prop.key, quantity });
    }

    for (const reservation of reservations) {
      const result = await PropInventory.updateOne(
        { themeId: theme._id, propKey: reservation.propKey },
        { $inc: { reserved: reservation.quantity } },
      );
      if (!result.matchedCount)
        throw new Error(`Could not reserve "${reservation.propKey}" inventory.`);
      updatedInventory.push(reservation);
    }
    return reservations;
  } catch (error) {
    await releasePropSlots(reservedSlots);
    for (const reservation of updatedInventory) {
      await PropInventory.updateOne(
        {
          themeId: theme._id,
          propKey: reservation.propKey,
          reserved: { $gte: reservation.quantity },
        },
        { $inc: { reserved: -reservation.quantity } },
      );
    }
    throw error;
  }
}

export async function releasePropSlots(slots) {
  for (const slot of slots) {
    await PropAvailability.updateOne(
      {
        themeId: slot.themeId,
        propKey: slot.propKey,
        dateKey: slot.dateKey,
        reserved: { $gte: slot.quantity },
      },
      { $inc: { reserved: -slot.quantity } },
    );
  }
}

export async function releasePackageProps(themeId, reservations, dateKeys) {
  const slots = reservations.flatMap(({ propKey, quantity }) =>
    dateKeys.map((dateKey) => ({ themeId, propKey, dateKey, quantity })),
  );
  await releasePropSlots(slots);
  for (const reservation of reservations) {
    await PropInventory.updateOne(
      { themeId, propKey: reservation.propKey, reserved: { $gte: reservation.quantity } },
      { $inc: { reserved: -reservation.quantity } },
    );
  }
}

export async function markPropsRented(themeId, reservations, dateKeys) {
  for (const reservation of reservations) {
    const result = await PropInventory.updateOne(
      { themeId, propKey: reservation.propKey, reserved: { $gte: reservation.quantity } },
      { $inc: { reserved: -reservation.quantity, rented: reservation.quantity } },
    );
    if (!result.modifiedCount) {
      throw new Error(`Could not move "${reservation.propKey}" from reserved to rented inventory.`);
    }
    await releasePropSlots(
      dateKeys.map((dateKey) => ({
        themeId,
        propKey: reservation.propKey,
        dateKey,
        quantity: reservation.quantity,
      })),
    );
  }
}

export async function markPropsReturned(themeId, reservations) {
  for (const reservation of reservations) {
    const result = await PropInventory.updateOne(
      { themeId, propKey: reservation.propKey, rented: { $gte: reservation.quantity } },
      { $inc: { rented: -reservation.quantity } },
    );
    if (!result.modifiedCount) {
      throw new Error(`Could not return "${reservation.propKey}" to inventory.`);
    }
  }
}

async function ensureSlot(packageId, dateKey, capacity) {
  try {
    await Inventory.updateOne(
      { packageId, dateKey },
      { $setOnInsert: { packageId, dateKey, capacity, reserved: 0 } },
      { upsert: true },
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
}

export async function reserveDates(packageId, dateKeys, capacity) {
  const reserved = [];
  try {
    for (const dateKey of dateKeys) {
      await ensureSlot(packageId, dateKey, capacity);
      const slot = await Inventory.findOneAndUpdate(
        { packageId, dateKey, $expr: { $lt: ["$reserved", "$capacity"] } },
        { $inc: { reserved: 1 } },
        { new: true },
      );
      if (!slot) {
        const error = new Error(
          `This package is not available on ${dateKey}. Please choose another date.`,
        );
        error.status = 409;
        throw error;
      }
      reserved.push(dateKey);
    }
    return reserved;
  } catch (error) {
    await releaseDates(packageId, reserved);
    throw error;
  }
}

export async function releaseDates(packageId, dateKeys) {
  if (!dateKeys.length) return;
  await Inventory.updateMany(
    { packageId, dateKey: { $in: dateKeys }, reserved: { $gt: 0 } },
    { $inc: { reserved: -1 } },
  );
}

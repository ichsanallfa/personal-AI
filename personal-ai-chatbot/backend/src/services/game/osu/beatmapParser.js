import fs from "fs";
import path from "path";
import { config } from "../../../config/env.js";
import { NotFoundError, ValidationError } from "../../../utils/appError.js";

export const parseBeatmapContent = (content) => {
  if (typeof content !== "string" || !content.trim()) {
    throw new ValidationError("Beatmap content must be a non-empty string");
  }

  const lines = content.split(/\r?\n/);
  let currentSection = "";
  let hasHitObjectsSection = false;

  const metadata = {
    title: "Unknown Beatmap",
    artist: "Unknown Artist",
    version: "Normal",
    creator: "Unknown",
  };

  const difficulty = {
    hp: 5,
    cs: 4,
    od: 5,
    ar: 5,
  };

  const hitObjects = [];

  for (const [lineIndex, rawLine] of lines.entries()) {
    const line = rawLine.trim();
    if (!line || line.startsWith("//")) continue;

    if (line.startsWith("[") && line.endsWith("]")) {
      currentSection = line.slice(1, -1);
      if (currentSection === "HitObjects") hasHitObjectsSection = true;
      continue;
    }

    if (currentSection === "Metadata") {
      const [key, ...vals] = line.split(":");
      const val = vals.join(":").trim();
      if (key === "Title") metadata.title = val;
      if (key === "Artist") metadata.artist = val;
      if (key === "Version") metadata.version = val;
      if (key === "Creator") metadata.creator = val;
    } else if (currentSection === "Difficulty") {
      const [key, ...vals] = line.split(":");
      const val = parseFloat(vals.join(":").trim());
      if (key === "HPDrainRate" && !isNaN(val)) difficulty.hp = val;
      if (key === "CircleSize" && !isNaN(val)) difficulty.cs = val;
      if (key === "OverallDifficulty" && !isNaN(val)) difficulty.od = val;
      if (key === "ApproachRate" && !isNaN(val)) difficulty.ar = val;
    } else if (currentSection === "HitObjects") {
      const parts = line.split(",");
      const [xValue, yValue, timeValue, typeValue] = parts;
      const integerFields = parts.length >= 5 &&
        [xValue, yValue, timeValue, typeValue].every((value) => /^\d+$/.test(value.trim()));
      const x = Number(xValue);
      const y = Number(yValue);
      const time = Number(timeValue);
      const typeBitmask = Number(typeValue);
      if (parts.length < 5 || !integerFields || ![x, y, time, typeBitmask].every(Number.isFinite) ||
        !Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(time) ||
        !Number.isInteger(typeBitmask) || x < 0 || x > 512 || y < 0 || y > 384 ||
        time < 0 || typeBitmask <= 0) {
        throw new ValidationError("Beatmap contains an invalid hit object", { line: lineIndex + 1 });
      }

      let type = "circle";
      if (typeBitmask & 2) type = "slider";
      else if (typeBitmask & 8) type = "spinner";

      // Standard osu! radius based on Circle Size (CS)
      const radius = Math.round(54.4 - 4.48 * (difficulty.cs || 4));

      hitObjects.push({
        x,
        y,
        time,
        type,
        radius: Math.max(16, radius),
      });
    }
  }

  if (!hasHitObjectsSection || hitObjects.length === 0) {
    throw new ValidationError("Beatmap must contain at least one valid hit object");
  }

  // Hit windows based on Overall Difficulty (OD) in milliseconds
  const od = difficulty.od || 5;
  const hitWindows = {
    300: Math.round(80 - 6 * od),
    100: Math.round(140 - 8 * od),
    50: Math.round(200 - 10 * od),
  };

  return {
    metadata,
    difficulty,
    hitWindows,
    totalObjects: hitObjects.length,
    durationMs: hitObjects.length > 0 ? hitObjects[hitObjects.length - 1].time : 0,
    hitObjects,
  };
};

const isPathInside = (rootPath, candidatePath) => {
  const relativePath = path.relative(rootPath, candidatePath);
  return relativePath !== ".." && !relativePath.startsWith(`..${path.sep}`) && !path.isAbsolute(relativePath);
};

export const parseBeatmapFile = (filePath, allowedRoot = config.osuBeatmapRoot) => {
  if (typeof filePath !== "string" || !filePath.trim() || filePath.includes("\0")) {
    throw new ValidationError("beatmapPath must be a non-empty string");
  }

  const resolvedRoot = path.resolve(allowedRoot);
  let realRoot;
  try {
    realRoot = fs.realpathSync(resolvedRoot);
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "ENOTDIR") {
      throw new NotFoundError("Allowed beatmap directory was not found");
    }
    throw error;
  }

  const resolvedFile = path.resolve(resolvedRoot, filePath);
  if (!isPathInside(resolvedRoot, resolvedFile)) {
    throw new ValidationError("Beatmap path must be inside the allowed beatmap directory");
  }
  if (path.extname(resolvedFile).toLowerCase() !== ".osu") {
    throw new ValidationError("Beatmap file must use the .osu extension");
  }

  let realFile;
  try {
    realFile = fs.realpathSync(resolvedFile);
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "ENOTDIR") {
      throw new NotFoundError("Beatmap file was not found");
    }
    throw error;
  }
  if (!isPathInside(realRoot, realFile)) {
    throw new ValidationError("Beatmap path resolves outside the allowed beatmap directory");
  }
  if (!fs.statSync(realFile).isFile()) {
    throw new ValidationError("Beatmap path must identify a file");
  }

  const content = fs.readFileSync(realFile, "utf-8");
  return parseBeatmapContent(content);
};

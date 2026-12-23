import { promises as fs } from "node:fs";
import path from "node:path";

export type SmartGlassesGroupId = "core" | "lens" | "calendar" | "files" | "data";

export type SmartGlassesScreenshotGroup = {
  groupId: SmartGlassesGroupId;
  images: string[];
};

const SCREENSHOTS_DIR = path.join(
  process.cwd(),
  "public",
  "photos",
  "portfolio",
  "p2",
  "smart-glasses",
);

/** Refreshed from the live app with `npm run capture-smart-glasses-p2`. */
const GROUP_FILES: Array<{ groupId: SmartGlassesGroupId; files: readonly string[] }> = [
  {
    groupId: "core",
    files: ["home.webp", "glasses-detail.webp", "profile.webp", "personal-info.webp"],
  },
  {
    groupId: "lens",
    files: [
      "lens-boarding.webp",
      "lens-navigation.webp",
      "lens-translate.webp",
      "lens-teleprompter.webp",
      "lens-recording.webp",
    ],
  },
  {
    groupId: "calendar",
    files: [
      "calendar-month.webp",
      "calendar-week.webp",
      "calendar-year.webp",
      "calendar-event.webp",
    ],
  },
  {
    groupId: "files",
    files: [
      "files-list.webp",
      "files-translate.webp",
      "files-map.webp",
      "files-teleprompter.webp",
      "files-video.webp",
    ],
  },
  {
    groupId: "data",
    files: ["data-month.webp", "data-year.webp", "data-exercise.webp", "data-assistant.webp"],
  },
];

const joinWebPath = (fileName: string) =>
  `/photos/portfolio/p2/smart-glasses/${encodeURIComponent(fileName)}`;

export async function getP2SmartGlassesScreenshotGroups(): Promise<SmartGlassesScreenshotGroup[]> {
  try {
    const entries = await fs.readdir(SCREENSHOTS_DIR, { withFileTypes: true });
    const available = new Set(
      entries.filter((entry) => entry.isFile()).map((entry) => entry.name),
    );

    return GROUP_FILES.map(({ groupId, files }) => ({
      groupId,
      images: files.filter((file) => available.has(file)).map(joinWebPath),
    })).filter((group) => group.images.length > 0);
  } catch {
    return [];
  }
}

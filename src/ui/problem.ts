/** An error whose message is written for the student and can be shown as it is. */
export class Problem extends Error {}

export const DOWNLOAD_PROBLEM = "Part of the page could not be downloaded. Check your internet connection, then reload.";

/** Loads part of the app on demand, with a clear message if the connection drops. */
export async function download<T>(load: () => Promise<T>): Promise<T> {
  try {
    return await load();
  } catch (error) {
    throw new Problem(DOWNLOAD_PROBLEM, { cause: error });
  }
}

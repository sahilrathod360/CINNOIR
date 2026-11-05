/**
 * Deterministic date formatter for movie and TV release dates (YYYY-MM-DD).
 * Avoids any SSR/client locale mismatch caused by toLocaleDateString(undefined, ...)
 */
export function formatReleaseDate(dateString: string): string {
  if (!dateString) return "";
  const match = dateString.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const months = [
      "January",
      "February",
      "March",
      "April",
      "May",
      "June",
      "July",
      "August",
      "September",
      "October",
      "November",
      "December",
    ];
    const year = match[1];
    const monthIndex = parseInt(match[2], 10) - 1;
    const month = months[monthIndex] || match[2];
    const day = parseInt(match[3], 10);
    return `${month} ${day}, ${year}`;
  }
  return dateString;
}

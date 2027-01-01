// Send only IDs from the current member's experience list. The CL screen
// revalidates ownership and asks for confirmation before adding sources.
export function coverLetterSelection(
  applicationId: string,
  selected: readonly string[],
  titles: ReadonlyMap<string, string>,
) {
  const ids = [...new Set(selected)].filter((id) => titles.has(id));
  if (!ids.length) return null;
  const path =
    '/applications/' + encodeURIComponent(applicationId) + '/cover-letters';
  return {
    href: path + '?experienceIds=' + ids.map(encodeURIComponent).join(','),
    titles: ids.map((id) => titles.get(id)!),
  };
}

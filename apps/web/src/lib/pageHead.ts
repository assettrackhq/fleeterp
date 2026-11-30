/**
 * What one screen calls itself.
 *
 * Only the title. The app is client-rendered, so the head has two audiences and
 * they read different halves of it: anything that does not run JavaScript — a
 * crawler, a Slack unfurl, a bookmark preview — sees `index.html` and nothing
 * else, which is why the description, the preview card and the robots policy
 * live there, site-wide. The title is different: React hoists the one rendered
 * here *above* the static one, so it is the title the window, the history entry
 * and the bookmark actually take. A description rendered here would land below
 * the static one instead and be read by nobody, so it is not written twice.
 *
 * Titles read "<page> · FleetERP", most specific first, because a tab strip
 * truncates from the right and the half that identifies the tab has to survive.
 */
const SITE_NAME = 'FleetERP';

export const pageHead = (title?: string) => ({
  meta: [
    {
      title:
        title === undefined
          ? `${SITE_NAME} — Fleet operations`
          : `${title} · ${SITE_NAME}`,
    },
  ],
});

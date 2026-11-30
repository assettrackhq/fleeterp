import { describe, expect, it } from 'vitest';
import { useNavigationStore } from './navigationStore';

/**
 * The drawer is the one piece of navigation state that is not a preference, and
 * the two are easy to collapse into one flag by accident — at which point
 * narrowing the sidebar on a desktop would also mean "the drawer is open", and
 * a phone would open on the menu after every reload.
 */
describe('the sidebar', () => {
  it('keeps the drawer and the rail apart', () => {
    const { openDrawer, closeDrawer, toggleCollapsed } =
      useNavigationStore.getState();

    expect(useNavigationStore.getState().isDrawerOpen).toBe(false);

    openDrawer();
    expect(useNavigationStore.getState().isDrawerOpen).toBe(true);

    // Collapsing is a width, not a dismissal.
    toggleCollapsed();
    expect(useNavigationStore.getState().isCollapsed).toBe(true);
    expect(useNavigationStore.getState().isDrawerOpen).toBe(true);

    closeDrawer();
    expect(useNavigationStore.getState().isDrawerOpen).toBe(false);
    expect(useNavigationStore.getState().isCollapsed).toBe(true);
  });

  it('starts closed, so a reload never opens on the menu', () => {
    expect(useNavigationStore.getInitialState().isDrawerOpen).toBe(false);
  });
});

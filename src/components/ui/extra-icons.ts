/**
 * Extra line icons drawn in the same style as the Design V2 set (24 by 24,
 * stroke 1.85, round caps), for the few names the handover set does not cover.
 * Together the two sets replace the 5 MB Material Symbols font.
 */
export const EXTRA_ICONS: Record<string, string> = {
  // A clock with a plus: more time asked for on an hourly job.
  more_time: '<path d="M20.5 12A8.5 8.5 0 1 1 12 3.5"/><path d="M12 7.5V12l3 2M18 2.5v6M15 5.5h6"/>',
  // A box with a plus: an extra (parts or added work) during a job.
  add_box: '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M12 8v8M8 12h8"/>',
  // Three lines: the console menu button.
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  // A chevron pointing up: Back to Top, and opening upwards.
  expand_less: '<path d="m6 15 6-6 6 6"/>',
  keyboard_arrow_up: '<path d="m6 15 6-6 6 6"/>',
  // A minus: one step less (the hours stepper).
  remove: '<path d="M5 12h14"/>',
  // A crown: Pro sellers and paid plans.
  crown: '<path d="M3 7.5 7.5 12 12 5l4.5 7L21 7.5 19 18H5z"/><path d="M5 21h14"/>',
  // A rosette with ribbons: a seller plan or a Pro badge.
  medal: '<circle cx="12" cy="9" r="6"/><path d="m8.5 13.9-1.5 7.1 5-3 5 3-1.5-7.1"/>',
  // A door with an arrow leaving it: sign out (sign in has the arrow coming in).
  logout: '<path d="M10 4H5v16h5M21 12H9m8-4 4 4-4 4"/>',
  // Classic telephone receiver, for calls and phone sign-in.
  handset:
    '<path d="M21.5 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 1.6 4.2 2 2 0 0 1 3.6 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L7.6 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
  // Two ticks: a chat message the other person has read.
  done_all: '<path d="m2 12.5 4.5 4.5L15 8.5"/><path d="m11.5 16 1 1L21 8.5"/>',
  backspace: '<path d="M21 5H8l-5 7 5 7h13z"/><path d="m11 9 6 6m0-6-6 6"/>',
  badge: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6.5 16a3 3 0 0 1 5 0M14 10h4M14 13h3"/>',
  cancel: '<circle cx="12" cy="12" r="9"/><path d="m15 9-6 6m0-6 6 6"/>',
  construction: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>',
  currency_exchange: '<path d="M4 9h13l-3-3M20 15H7l3 3"/>',
  delete: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  description: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  face: '<circle cx="12" cy="12" r="9"/><path d="M9 10h.01M15 10h.01M8.5 14.5a4 4 0 0 0 7 0"/>',
  gavel: '<path d="m14 4 6 6M11 7l6 6M12.5 8.5 5 16l3 3 7.5-7.5M3 21h8"/>',
  group: '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 6"/>',
  more_horiz: '<circle cx="6" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
  more_vert: '<circle cx="12" cy="6" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="18" r="1.4" fill="currentColor" stroke="none"/>',
  person_off: '<circle cx="10" cy="8" r="3.5"/><path d="M3.5 20a6.5 6.5 0 0 1 10.4-5.2M16 15l5 5m0-5-5 5"/>',
  pause_circle: '<circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
  send: '<path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/>',
  trending_down: '<path d="m3 7 6 6 4-4 8 8M21 11v6h-6"/>',
  trending_up: '<path d="m3 17 6-6 4 4 8-8M21 13V7h-6"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  // Two arrows, up and down: the sort order on Browse.
  swap_vert: '<path d="M8 20V4M4 8l4-4 4 4M16 4v16M12 16l4 4 4-4"/>',
  open_in_new: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
  dot: '<circle cx="12" cy="12" r="3"/>',
  // A car: the seller is on the way.
  directions_car: '<path d="M3.5 16.5v-4L6 7h12l2.5 5.5v4z"/><path d="M4 12.5h16"/><circle cx="7.5" cy="17" r="1.8"/><circle cx="16.5" cy="17" r="1.8"/>',
  // Crosshair: Use My Location.
  my_location: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  // Two sheets: Copy Link.
  content_copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  // A picture: work photos.
  photo_library: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="m21 16-5-5-9 9"/>',
  // A chain link: profile link.
  link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
};

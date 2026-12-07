/**
 * A template mounts afresh on every navigation, so each new screen (and the
 * real page replacing its loading outline) eases in with the CSS page-in
 * animation. CSS only: smooth even while the phone is busy running JS.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-in">{children}</div>;
}

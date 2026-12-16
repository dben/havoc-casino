// The engine has already settled the action. Keep the old screen visible until
// the last animation finishes, unless the player navigates away.
export async function playTableMotion(root, animate) {
  if (!root.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  root.inert = true;
  try {
    await Promise.allSettled(animate().map((motion) => motion.finished));
  } finally {
    root.inert = false;
  }
}

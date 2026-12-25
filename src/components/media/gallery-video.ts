// Leave native controls available even when automatic playback is disabled.
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const connection = (navigator as Navigator & { connection?: { saveData: boolean } }).connection;
const visible = new Set<HTMLVideoElement>();
const pausedByViewer = new WeakSet<HTMLVideoElement>();
const systemPauses = new WeakSet<HTMLVideoElement>();

function sync(video: HTMLVideoElement) {
  if (!visible.has(video) || document.hidden) {
    if (!video.paused) {
      systemPauses.add(video);
      video.pause();
    }
    return;
  }
  if (
    !motion.matches &&
    !connection?.saveData &&
    !pausedByViewer.has(video) &&
    video.muted &&
    !video.ended &&
    video.paused
  ) {
    video.play().catch(() => {
      /* The browser may require a user gesture. */
    });
  }
}

const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      const video = entry.target as HTMLVideoElement;
      if (entry.isIntersecting && entry.intersectionRatio >= 0.15) visible.add(video);
      else visible.delete(video);
      sync(video);
    }
  },
  { threshold: [0, 0.15] },
);

for (const video of document.querySelectorAll<HTMLVideoElement>('video[data-gallery-video]')) {
  video.addEventListener('pause', () => {
    if (!systemPauses.delete(video)) pausedByViewer.add(video);
  });
  video.addEventListener('play', () => pausedByViewer.delete(video));
  observer.observe(video);
}
document.addEventListener('visibilitychange', () => visible.forEach(sync));
motion.addEventListener('change', () => {
  for (const video of visible) {
    if (motion.matches) video.pause();
    else sync(video);
  }
});

for (const button of document.querySelectorAll<HTMLButtonElement>('.fullscreen-btn')) {
  const container = button.parentElement!;
  if (!document.fullscreenEnabled || !container.requestFullscreen) button.hidden = true;
  button.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await container.requestFullscreen();
    } catch {
      // The native player still offers its own fullscreen control.
      button.hidden = true;
    }
  });
}

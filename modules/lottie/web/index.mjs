import { moduleURL } from "exact:modules";
// The light build draws SVG and leaves out Lottie's expressions, which need eval.
// Its `.js` is named `.cjs` here, so that it also loads in an app whose package.json says "module".
import lottie from "./lottie-web-5.13.0/lottie_light.min.cjs";

// Exact's tests step this clock. Lottie's own play() runs on the wall clock, so it is never used.
const now = () => (globalThis.exactClock ?? performance).now();

/** The `lottie-view` tag. It asks the browser for frames only while the animation moves. */
class LottieView {
  constructor({ element, props, events }) {
    this.events = events;
    this.box = document.createElement("div");
    this.box.style.cssText = "width:100%;height:100%;overflow:hidden";
    element.append(this.box);
    this.paused = true;
    this.playing = false;
    this.time = 0;
    this.frame = 0;
    // A hidden tab gets no frames. Without this, the animation would jump when the tab returns.
    this.returned = () => { this.last = now(); };
    document.addEventListener("visibilitychange", this.returned);
    this.setProps(props);
  }

  /** Milliseconds, and 0 until a file has loaded. */
  get duration() {
    return this.animation ? this.animation.totalFrames / this.animation.frameRate * 1000 : 0;
  }

  get atEnd() {
    return this.duration > 0 && this.time >= this.duration;
  }

  setProps({ source, paused, loop, speed }) {
    this.loop = loop;
    this.speed = speed;
    if (source !== this.source) {
      this.source = source;
      this.load(source);
    }
    // Play after the end starts again, as on a video.
    if (this.paused && !paused && this.atEnd) this.show(0);
    this.paused = paused;
    this.follow();
  }

  destroy() {
    this.unload();
    cancelAnimationFrame(this.frame);
    document.removeEventListener("visibilitychange", this.returned);
    this.box.remove();
  }

  unload() {
    this.loading?.abort();
    this.animation?.destroy();
    this.animation = undefined;
    this.time = 0;
  }

  async load(source) {
    this.unload();
    const { signal } = this.loading = new AbortController();
    let problem = `No file ${source}. List its folder under assets in app.json.`;
    try {
      const reply = await fetch(moduleURL(source), { signal });
      if (!reply.ok) throw new Error(`${reply.status}`);
      problem = `${source} is not a Lottie file that this player can read.`;
      const data = await reply.json();
      if (signal.aborted) return;
      if (!Array.isArray(data?.layers) || !(data.fr > 0) || !(data.op > data.ip)) throw new Error("not Lottie");
      this.animation = lottie.loadAnimation({
        container: this.box, renderer: "svg", loop: false, autoplay: false, animationData: data,
      });
      this.show(0);
    } catch {
      if (signal.aborted) return;
      this.unload();
      this.events.emit("failed", problem);
      return;
    }
    this.follow();
  }

  follow() {
    const playing = !this.paused && this.duration > 0 && (this.loop || !this.atEnd);
    if (playing === this.playing) return;
    this.playing = playing;
    cancelAnimationFrame(this.frame);
    if (!playing) return;
    this.last = now();
    const step = () => {
      const time = now();
      const passed = time - this.last;
      this.last = time;
      this.frame = requestAnimationFrame(step);
      this.advance(passed);
    };
    this.frame = requestAnimationFrame(step);
  }

  advance(milliseconds) {
    if (!(this.speed > 0) || !(milliseconds > 0)) return;
    const next = this.time + milliseconds * this.speed;
    if (next < this.duration) return this.show(next);
    if (this.loop) return this.show(next % this.duration);
    this.show(this.duration);
    this.follow();
    this.events.emit("finished");
  }

  show(milliseconds) {
    this.time = milliseconds;
    const { totalFrames, frameRate } = this.animation;
    // At exactly the last frame's end, Lottie hides every layer. Stay just inside it.
    this.animation.goToAndStop(Math.min(milliseconds / 1000 * frameRate, totalFrames - 0.01), true);
  }
}

export const roster = { "lottie-view": { view: LottieView } };

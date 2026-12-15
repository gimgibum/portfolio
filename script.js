(() => {
  const stage = document.querySelector(".story-stage");
  const canvas = document.querySelector("#story-canvas");
  const fallback = document.querySelector("#story-fallback");
  const panels = [...document.querySelectorAll("[data-story-panel]")];
  const progressButtons = [...document.querySelectorAll("[data-story-step]")];

  if (!stage || !canvas || panels.length === 0) return;

  const context = canvas.getContext("2d");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const particleCount = window.matchMedia("(max-width: 640px)").matches ? 360 : 680;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const tau = Math.PI * 2;
  const pointer = { x: 0, y: 0 };
  let width = window.innerWidth;
  let height = window.innerHeight;
  let progress = 0;
  let activePanel = -1;
  let animationFrame = 0;
  let stageIsVisible = true;

  if (!context) {
    canvas.hidden = true;
    fallback.hidden = false;
  }

  function createShape(chapter, index) {
    const ratio = (index + 0.5) / particleCount;
    const angle = index * goldenAngle;

    if (chapter === 0) {
      const y = 1 - 2 * ratio;
      const radius = 1.8 * Math.sqrt(1 - y * y);
      return { x: radius * Math.cos(angle), y: y * 1.8, z: radius * Math.sin(angle) };
    }

    if (chapter === 1) {
      const lane = index % 4;
      const around = Math.floor(index / 4) / Math.ceil(particleCount / 4) * tau;
      const radius = 0.8 + lane * 0.42;
      return {
        x: Math.cos(around) * radius * 1.15,
        y: Math.sin(around) * radius * 0.62,
        z: Math.sin(around * 2 + lane) * 0.5
      };
    }

    if (chapter === 2) {
      const z = (ratio * 2 - 1) * 2.3;
      const radius = 0.48 + (1 - ratio) * 0.78;
      return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius, z };
    }

    if (chapter === 3) {
      const columns = 13;
      const rows = 9;
      const layerSize = columns * rows;
      const layers = Math.ceil(particleCount / layerSize);
      const column = index % columns;
      const row = Math.floor(index / columns) % rows;
      const layer = Math.floor(index / layerSize);
      return {
        x: (column - (columns - 1) / 2) * 0.23,
        y: (row - (rows - 1) / 2) * 0.23,
        z: (layer - (layers - 1) / 2) * 0.23
      };
    }

    if (chapter === 4) {
      const layer = index % 6;
      const around = Math.floor(index / 6) / Math.ceil(particleCount / 6) * tau;
      const radius = 0.78 + (layer % 3) * 0.42;
      return {
        x: Math.cos(around) * radius,
        y: Math.sin(around) * radius * 0.64,
        z: (layer - 2.5) * 0.25
      };
    }

    const arm = index % 12;
    const along = Math.floor(index / 12) / Math.ceil(particleCount / 12);
    const spoke = arm / 12 * tau;
    const radius = 0.18 + along * 2.2;
    return {
      x: Math.cos(spoke) * radius,
      y: Math.sin(spoke) * radius,
      z: (along - 0.5) * 0.9 + Math.sin(spoke * 3) * 0.2
    };
  }

  const shapes = Array.from({ length: panels.length }, (_, chapter) =>
    Array.from({ length: particleCount }, (_, index) => createShape(chapter, index))
  );

  function resizeCanvas() {
    width = window.innerWidth;
    height = window.innerHeight;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.6);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    if (context) {
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      draw(performance.now() / 1000);
    }
  }

  function updateStory() {
    const scrollableDistance = Math.max(1, stage.offsetHeight - window.innerHeight);
    const stageProgress = Math.min(1, Math.max(0, (window.scrollY - stage.offsetTop) / scrollableDistance));
    progress = stageProgress * (panels.length - 1);
    const nextPanel = Math.min(panels.length - 1, Math.round(progress));

    if (nextPanel !== activePanel) {
      activePanel = nextPanel;
      panels.forEach((panel, index) => {
        const isActive = index === activePanel;
        panel.classList.toggle("is-active", isActive);
        panel.setAttribute("aria-hidden", String(!isActive));
        panel.inert = !isActive;
      });
      progressButtons.forEach((button, index) => {
        button.classList.toggle("is-active", index === activePanel);
        button.setAttribute("aria-current", index === activePanel ? "step" : "false");
      });
    }

    if (reducedMotion.matches) draw(performance.now() / 1000);
  }

  function draw(time) {
    if (!context) return;

    context.clearRect(0, 0, width, height);
    const scenePosition = Math.min(panels.length - 1, Math.max(0, progress));
    const from = Math.floor(scenePosition);
    const to = Math.min(panels.length - 1, from + 1);
    const amount = scenePosition - from;
    const blend = amount * amount * (3 - 2 * amount);
    const yaw = time * 0.075 + pointer.x * 0.22;
    const pitch = Math.sin(time * 0.16) * 0.06 + pointer.y * 0.16;
    const cosYaw = Math.cos(yaw);
    const sinYaw = Math.sin(yaw);
    const cosPitch = Math.cos(pitch);
    const sinPitch = Math.sin(pitch);
    const scale = Math.min(width, height) * (width <= 640 ? 0.22 : 0.235);
    const centerX = width * (width <= 640 ? 0.73 : 0.69);
    const centerY = height * 0.51;
    const projected = new Array(particleCount);

    context.save();
    context.translate(centerX, centerY);
    context.rotate(time * 0.018 + pointer.x * 0.04);
    context.strokeStyle = "rgba(198, 243, 107, 0.105)";
    context.lineWidth = 0.7;
    for (let ring = 0; ring < 3; ring += 1) {
      context.beginPath();
      context.ellipse(0, 0, scale * (0.62 + ring * 0.3), scale * (0.18 + ring * 0.055), ring * 0.62, 0, tau);
      context.stroke();
    }
    context.restore();

    for (let index = 0; index < particleCount; index += 1) {
      const start = shapes[from][index];
      const end = shapes[to][index];
      const breathing = 1 + Math.sin(time * 0.45 + index * 0.037) * 0.018;
      const x = (start.x + (end.x - start.x) * blend) * breathing;
      const y = (start.y + (end.y - start.y) * blend) * breathing;
      const z = start.z + (end.z - start.z) * blend;
      const turnedX = x * cosYaw - z * sinYaw;
      const turnedZ = x * sinYaw + z * cosYaw;
      const turnedY = y * cosPitch - turnedZ * sinPitch;
      const depth = y * sinPitch + turnedZ * cosPitch;
      const perspective = 5.4 / (5.4 + depth);
      projected[index] = {
        x: centerX + turnedX * scale * perspective,
        y: centerY + turnedY * scale * perspective,
        z: depth,
        radius: Math.max(0.65, (1.3 + (depth + 2.5) * 0.28) * perspective),
        alpha: Math.min(0.9, 0.34 + (depth + 2.4) * 0.12)
      };
    }

    context.lineWidth = 0.7;
    for (let index = 0; index < particleCount; index += 1) {
      const point = projected[index];
      for (let offset = 1; offset <= 3; offset += 1) {
        const neighbor = projected[(index + offset * 7) % particleCount];
        const distance = Math.hypot(point.x - neighbor.x, point.y - neighbor.y);
        if (distance < 48) {
          context.strokeStyle = `rgba(198, 243, 107, ${(1 - distance / 48) * 0.14})`;
          context.beginPath();
          context.moveTo(point.x, point.y);
          context.lineTo(neighbor.x, neighbor.y);
          context.stroke();
        }
      }
    }

    for (let index = 0; index < particleCount; index += 1) {
      const point = projected[index];
      const twinkle = 0.76 + Math.sin(time * 1.4 + index * 1.71) * 0.24;
      context.beginPath();
      context.fillStyle = `rgba(219, 240, 183, ${point.alpha * twinkle})`;
      context.arc(point.x, point.y, point.radius, 0, tau);
      context.fill();
    }
  }

  function animate(timestamp) {
    draw(timestamp / 1000);
    if (!reducedMotion.matches && !document.hidden && stageIsVisible) {
      animationFrame = window.requestAnimationFrame(animate);
    }
  }

  function startAnimation() {
    window.cancelAnimationFrame(animationFrame);
    if (!reducedMotion.matches && !document.hidden && stageIsVisible) {
      animationFrame = window.requestAnimationFrame(animate);
    } else {
      draw(performance.now() / 1000);
    }
  }

  window.addEventListener("scroll", updateStory, { passive: true });
  window.addEventListener("resize", () => {
    resizeCanvas();
    updateStory();
  });
  stage.addEventListener("pointermove", (event) => {
    pointer.x = event.clientX / Math.max(1, width) - 0.5;
    pointer.y = event.clientY / Math.max(1, height) - 0.5;
    if (reducedMotion.matches) draw(performance.now() / 1000);
  }, { passive: true });
  progressButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const step = Number(button.dataset.storyStep);
      const distance = stage.offsetHeight - window.innerHeight;
      const top = stage.offsetTop + distance * step / (panels.length - 1);
      window.scrollTo({ top, behavior: reducedMotion.matches ? "auto" : "smooth" });
    });
  });
  if ("IntersectionObserver" in window) {
    const stageObserver = new IntersectionObserver(([entry]) => {
      stageIsVisible = entry.isIntersecting;
      if (stageIsVisible) startAnimation();
      else window.cancelAnimationFrame(animationFrame);
    });
    stageObserver.observe(stage);
  }
  document.addEventListener("visibilitychange", startAnimation);
  reducedMotion.addEventListener("change", startAnimation);

  resizeCanvas();
  updateStory();
  startAnimation();
})();

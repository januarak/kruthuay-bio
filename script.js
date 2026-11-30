(() => {
  "use strict";
  const data = window.BIO_DATA;
  const campaign = document.body.dataset.campaign;
  const $ = (id) => document.getElementById(id);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const page = document.querySelector(".page");

  // โครงหน้าใช้ร่วมกันทุกแคมเปญ
  page.innerHTML = `
    <section class="profile-content" aria-label="หน้าโปรไฟล์">
      <img class="avatar" id="avatar" alt="รูปโปรไฟล์ครูถ้วย" width="1254" height="1254">
      <h1 class="headline" id="headline"></h1>
      <p class="description" id="description"></p>
    </section>
    <section aria-label="ลิงก์แนะนำ">
      <div class="section-title"><span class="spark">✦</span>
        <h2>คลิกที่เมนูด้านล่างได้เลยค่ะ</h2><span class="spark">✦</span></div>
      <div class="links" id="links"></div>
    </section>
    <section class="bio-slider" id="slider" aria-label="สไลด์รูปภาพ" hidden>
      <div class="bio-slider-viewport" id="viewport">
        <div class="bio-slider-track" id="track"></div>
        <button type="button" class="bio-slider-nav bio-slider-prev" id="prev" aria-label="รูปก่อนหน้า">❮</button>
        <button type="button" class="bio-slider-nav bio-slider-next" id="next" aria-label="รูปถัดไป">❯</button>
      </div>
      <div class="bio-slider-dots" id="dots"></div>
    </section>
    <footer><p id="footer"></p><button type="button" class="copy-link" id="copy">⧉ คัดลอกลิงก์หน้านี้</button></footer>`;
  document.body.insertAdjacentHTML(
    "afterbegin",
    `
    <div class="background-glow bg-one" aria-hidden="true"></div>
    <div class="background-glow bg-two" aria-hidden="true"></div>
    <div id="snow" aria-hidden="true"></div>
    <div class="toast" id="toast" role="status"></div>`,
  );

  const colors = {
    "--bg": data.background,
    "--accent": data.accent,
    "--gold": data.accent2,
  };
  for (const [name, value] of Object.entries(colors)) {
    document.documentElement.style.setProperty(name, value);
  }
  for (const id of ["headline", "description", "footer"])
    $(id).textContent = data[id];
  $("avatar").src = data.avatar;

  function safeUrl(value) {
    try {
      const url = new URL(value);
      return ["https:", "http:"].includes(url.protocol) ? url.href : null;
    } catch {
      return null;
    }
  }
  function externalLink(element, url) {
    element.href = url;
    element.target = "_blank";
    element.rel = "noopener noreferrer";
  }
  let toastTimer;
  function toast(message) {
    $("toast").textContent = message;
    $("toast").classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("toast").classList.remove("show"), 2300);
  }

  // เลือกลิงก์ตามหน้า Bio ส่วนหน้าแรกใช้ data.js
  for (const item of data.links) {
    const register = item.id === "register";
    const value =
      campaign === "home"
        ? item.url
        : (window.CAMPAIGNS[campaign]?.[item.id] ?? item.url);
    const url = safeUrl(value);
    const card = document.createElement("a");
    card.className = `link-card${register ? " register" : ""}`;
    card.innerHTML = `<span class="link-icon"><img alt="" width="90" height="90"></span>
      <span class="link-copy"><span class="link-title"></span><span class="link-subtitle" style="display:block"></span><span class="link-badge"></span></span>
      <span class="link-arrow" aria-hidden="true">›</span>`;
    card.querySelector("img").src = item.image;
    for (const field of ["title", "subtitle", "badge"]) {
      card.querySelector(`.link-${field}`).textContent = item[field];
    }
    if (url) externalLink(card, url);
    else {
      card.href = "#";
      card.setAttribute("aria-disabled", "true");
      card.addEventListener("click", (event) => {
        event.preventDefault();
        toast("ยังไม่ได้กำหนดลิงก์");
      });
    }
    $("links").append(card);
  }
  $("copy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      toast("คัดลอกลิงก์แล้ว");
    } catch {
      prompt("คัดลอกลิงก์นี้", location.href);
    }
  });

  // สไลด์ 1–5 รูป: ปัดได้ เล่นอัตโนมัติ และหยุดเมื่อไม่อยู่หน้าเว็บ
  const slides = data.slides.filter((item) => item.image).slice(0, 5);
  if (slides.length) {
    const root = $("slider"),
      track = $("track"),
      dots = $("dots");
    let current = 0,
      timer,
      touchStart;
    slides.forEach((item, i) => {
      const slide = document.createElement("div");
      slide.className = "bio-slider-item";
      const img = new Image(1200, 1200);
      img.src = item.image;
      img.alt = item.alt;
      img.loading = i === 0 ? "eager" : "lazy";
      img.decoding = "async";
      const url = safeUrl(item.url);
      if (url) {
        const link = document.createElement("a");
        externalLink(link, url);
        link.append(img);
        slide.append(link);
      } else slide.append(img);
      track.append(slide);
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "bio-slider-dot";
      dot.setAttribute("aria-label", `ดูภาพที่ ${i + 1}`);
      dot.addEventListener("click", () => navigate(i));
      dots.append(dot);
    });
    function show(index) {
      current = (index + slides.length) % slides.length;
      track.style.transform = `translateX(-${current * 100}%)`;
      Array.from(dots.children).forEach((dot, i) => {
        dot.classList.toggle("is-active", i === current);
        dot.setAttribute("aria-current", String(i === current));
        track.children[i].inert = i !== current;
      });
    }
    function stop() {
      clearInterval(timer);
    }
    function start() {
      stop();
      if (
        slides.length > 1 &&
        !document.hidden &&
        !motion.matches &&
        !root.matches(":hover") &&
        !root.contains(document.activeElement)
      ) {
        timer = setInterval(() => show(current + 1), 4000);
      }
    }
    function navigate(index) {
      show(index);
      start();
    }
    $("prev").onclick = () => navigate(current - 1);
    $("next").onclick = () => navigate(current + 1);
    root.addEventListener("mouseenter", stop);
    root.addEventListener("mouseleave", start);
    root.addEventListener("focusin", stop);
    root.addEventListener("focusout", () => setTimeout(start, 0));
    $("viewport").addEventListener(
      "touchstart",
      (event) => {
        touchStart = event.changedTouches[0].screenX;
        stop();
      },
      { passive: true },
    );
    $("viewport").addEventListener(
      "touchend",
      (event) => {
        const delta = event.changedTouches[0].screenX - touchStart;
        if (Math.abs(delta) > 40) show(current + (delta < 0 ? 1 : -1));
        start();
      },
      { passive: true },
    );
    $("viewport").addEventListener("touchcancel", start);
    document.addEventListener("visibilitychange", start);
    motion.addEventListener("change", start);
    root.hidden = false;
    if (slides.length === 1)
      $("prev").hidden = $("next").hidden = dots.hidden = true;
    show(0);
    start();
  }

  // ลดจำนวนเกล็ดหิมะเพื่อลดภาระการแสดงผล
  if (!motion.matches) {
    const flakes = document.createDocumentFragment();
    const count = innerWidth < 600 ? 30 : 50;
    for (let i = 0; i < count; i++) {
      const flake = document.createElement("span");
      const duration = 15 + Math.random() * 20;
      flake.className = "snowflake";
      flake.style.cssText = `left:${Math.random() * 100}%;--size:${2 + Math.random() * 5}px;--opacity:${0.4 + Math.random() * 0.5};--duration:${duration}s;--delay:${-Math.random() * duration}s;--drift:${-80 + Math.random() * 160}px`;
      flakes.append(flake);
    }
    $("snow").append(flakes);
  }
})();

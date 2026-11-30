(() => {
  "use strict";

  const data = window.BIO_DATA;
  const campaign = document.body.dataset.campaign || "home";
  const page = document.querySelector(".page");
  const $ = (id) => document.getElementById(id);
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

  if (!page || !data || !Array.isArray(data.links)) {
    if (page) page.textContent = "ไม่สามารถโหลดข้อมูลหน้า Bio ได้";
    console.error("ข้อมูล Bio ไม่ครบ: ตรวจสอบไฟล์ data.js");
    return;
  }

  // ทุกหน้าแคมเปญใช้หน้าตาและเนื้อหาร่วมกัน
  page.innerHTML = `
    <section class="profile-content" aria-label="หน้าโปรไฟล์">
      <img class="avatar" id="avatar" alt="รูปโปรไฟล์ครูถ้วย" width="1254" height="1254">
      <h1 class="headline" id="headline"></h1>
      <p class="description" id="description"></p>
    </section>
    <section aria-label="ลิงก์แนะนำ">
      <div class="section-title"><span class="spark" aria-hidden="true">✦</span>
        <h2>คลิกที่เมนูด้านล่างได้เลยค่ะ</h2><span class="spark" aria-hidden="true">✦</span></div>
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

  document.body.insertAdjacentHTML("afterbegin", `
    <div class="background-glow bg-one" aria-hidden="true"></div>
    <div class="background-glow bg-two" aria-hidden="true"></div>
    <div id="snow" aria-hidden="true"></div>
    <div class="toast" id="toast" role="status" aria-live="polite"></div>`);

  const rootStyle = document.documentElement.style;
  rootStyle.setProperty("--bg", data.background || "#102743");
  rootStyle.setProperty("--accent", data.accent || "#69f0b5");
  rootStyle.setProperty("--gold", data.accent2 || "#e9bc65");
  for (const id of ["headline", "description", "footer"]) {
    $(id).textContent = data[id] || "";
  }
  if (data.avatar) $("avatar").src = data.avatar;

  function safeUrl(value) {
    if (typeof value !== "string" || !value.trim()) return null;
    try {
      const url = new URL(value);
      return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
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
    const el = $("toast");
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2300);
  }

  // อย่าใช้ลิงก์หน้าแรกแทนแคมเปญที่ยังไม่กรอก: จะทำให้วัดผลผิด
  const campaignLinks = window.CAMPAIGNS?.[campaign];
  const trackedCampaignLinks = new Set(["register", "community"]);
  for (const item of data.links) {
    if (item.enabled === false) continue;
    const needsOverride = campaign !== "home" && trackedCampaignLinks.has(item.id);
    const rawUrl = needsOverride ? campaignLinks?.[item.id] : item.url;
    const url = safeUrl(rawUrl);
    const card = document.createElement(url ? "a" : "button");
    card.className = `link-card${item.id === "register" ? " register" : ""}`;
    card.dataset.linkId = item.id || "";
    if (url) externalLink(card, url);
    else {
      card.type = "button";
      card.classList.add("link-unavailable");
      card.addEventListener("click", () => toast("ยังไม่ได้กำหนดลิงก์ของหน้านี้"));
    }
    card.innerHTML = `
      <span class="link-icon"><img alt="" width="90" height="90"></span>
      <span class="link-copy">
        <span class="link-title"></span>
        <span class="link-subtitle"></span>
        <span class="link-badge"></span>
      </span>
      <span class="link-arrow" aria-hidden="true">›</span>`;
    if (item.image) card.querySelector("img").src = item.image;
    else card.querySelector(".link-icon").hidden = true;
    for (const field of ["title", "subtitle", "badge"]) {
      const element = card.querySelector(`.link-${field}`);
      element.textContent = item[field] || "";
      if (!item[field]) element.hidden = true;
    }
    $("links").append(card);
  }

  $("copy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      toast("คัดลอกลิงก์แล้ว");
    } catch {
      window.prompt("คัดลอกลิงก์นี้", location.href);
    }
  });

  // สไลด์รูป 1:1 สูงสุด 5 ภาพ: ปัด, กดลูกศร/จุด, เลื่อนอัตโนมัติ
  const slides = (Array.isArray(data.slides) ? data.slides : [])
    .filter((item) => item && item.image)
    .slice(0, 5);
  if (slides.length) {
    const slider = $("slider");
    const track = $("track");
    const dots = $("dots");
    const viewport = $("viewport");
    const images = [];
    let current = 0;
    let timer = null;
    let touchStart = null;

    slides.forEach((item, index) => {
      const slide = document.createElement("div");
      slide.className = "bio-slider-item";
      const img = new Image(1200, 1200);
      img.alt = item.alt || `ภาพสไลด์ ${index + 1}`;
      img.loading = index < 2 ? "eager" : "lazy";
      img.decoding = "async";
      img.src = item.image;
      images.push(img);
      const url = safeUrl(item.url);
      if (url) {
        const a = document.createElement("a");
        externalLink(a, url);
        a.append(img);
        slide.append(a);
      } else {
        slide.append(img);
      }
      track.append(slide);
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "bio-slider-dot";
      dot.setAttribute("aria-label", `ดูภาพที่ ${index + 1}`);
      dot.addEventListener("click", () => navigate(index));
      dots.append(dot);
    });

    function show(index) {
      current = (index + slides.length) % slides.length;
      // โหลดภาพถัดไประหว่างกำลังแสดงภาพปัจจุบัน
      images[(current + 1) % slides.length].loading = "eager";
      track.style.transform = `translateX(-${current * 100}%)`;
      [...dots.children].forEach((dot, i) => {
        const active = i === current;
        dot.classList.toggle("is-active", active);
        dot.setAttribute("aria-current", String(active));
        track.children[i].inert = !active;
        track.children[i].setAttribute("aria-hidden", String(!active));
      });
    }
    function stop() {
      clearInterval(timer);
      timer = null;
    }
    function start() {
      stop();
      if (slides.length > 1 && !document.hidden && !motion.matches &&
          !slider.matches(":hover") && !slider.contains(document.activeElement)) {
        timer = setInterval(() => show(current + 1), 4000);
      }
    }
    function navigate(index) {
      show(index);
      start();
    }
    $("prev").addEventListener("click", () => navigate(current - 1));
    $("next").addEventListener("click", () => navigate(current + 1));
    slider.addEventListener("mouseenter", stop);
    slider.addEventListener("mouseleave", start);
    slider.addEventListener("focusin", stop);
    slider.addEventListener("focusout", () => setTimeout(start, 0));
    viewport.addEventListener("touchstart", (event) => {
      touchStart = event.changedTouches[0].screenX;
      stop();
    }, { passive: true });
    viewport.addEventListener("touchend", (event) => {
      if (touchStart !== null) {
        const delta = event.changedTouches[0].screenX - touchStart;
        if (Math.abs(delta) > 40) show(current + (delta < 0 ? 1 : -1));
      }
      touchStart = null;
      start();
    }, { passive: true });
    viewport.addEventListener("touchcancel", () => {
      touchStart = null;
      start();
    });
    document.addEventListener("visibilitychange", start);
    motion.addEventListener("change", start);
    slider.hidden = false;
    if (slides.length === 1) {
      $("prev").hidden = true;
      $("next").hidden = true;
      dots.hidden = true;
    }
    show(0);
    start();
  }

  // เกล็ดหิมะอยู่หลังหน้า Bio และไม่บังการกดปุ่ม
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

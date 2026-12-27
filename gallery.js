
const lightbox = document.getElementById("photoLightbox");
const lightboxImage = document.getElementById("lightboxImage");
const lightboxCaption = document.getElementById("lightboxCaption");
const closeButton = document.getElementById("lightboxClose");
const prevButton = document.getElementById("lightboxPrev");
const nextButton = document.getElementById("lightboxNext");

let currentIndex = 0;

function getVisiblePhotos() {
  return [...document.querySelectorAll(".photo-card")]
    .filter(card => !card.hidden);
}

function openLightbox(card) {
  const photos = getVisiblePhotos();
  currentIndex = photos.indexOf(card);

  if (currentIndex < 0) return;

  showPhoto();
  lightbox.classList.add("active");
  lightbox.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  closeButton.focus();
}

function showPhoto() {
  const photos = getVisiblePhotos();
  if (!photos.length) return;

  currentIndex = (currentIndex + photos.length) % photos.length;

  const card = photos[currentIndex];
  const image = card.querySelector("img");
  const caption = card.querySelector("figcaption");

  lightboxImage.src = image.src;
  lightboxImage.alt = image.alt;
  lightboxCaption.textContent = caption
    ? caption.textContent.trim()
    : image.alt;
}

function closeLightbox() {
  lightbox.classList.remove("active");
  lightbox.setAttribute("aria-hidden", "true");
  lightboxImage.src = "";
  document.body.style.overflow = "";
}

document.querySelectorAll(".photo-card img").forEach(image => {
  image.tabIndex = 0;
  image.setAttribute("role", "button");
  image.setAttribute("aria-label", `Enlarge ${image.alt}`);

  image.addEventListener("click", () => {
    openLightbox(image.closest(".photo-card"));
  });

  image.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openLightbox(image.closest(".photo-card"));
    }
  });
});

closeButton.addEventListener("click", closeLightbox);

prevButton.addEventListener("click", () => {
  currentIndex--;
  showPhoto();
});

nextButton.addEventListener("click", () => {
  currentIndex++;
  showPhoto();
});

lightbox.addEventListener("click", event => {
  if (event.target === lightbox) closeLightbox();
});

document.addEventListener("keydown", event => {
  if (!lightbox.classList.contains("active")) return;

  if (event.key === "Escape") closeLightbox();
  if (event.key === "ArrowLeft") {
    currentIndex--;
    showPhoto();
  }
  if (event.key === "ArrowRight") {
    currentIndex++;
    showPhoto();
  }
});

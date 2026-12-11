const API = '/api';

// ===== Mobile menu toggle =====
const hamburger = document.getElementById('hamburger');
const menu = document.getElementById('menu');

hamburger.addEventListener('click', () => {
  menu.classList.toggle('open');
});

menu.querySelectorAll('a').forEach(link => {
  link.addEventListener('click', () => menu.classList.remove('open'));
});

// ===== Scroll reveal animation =====
const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('show');
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.15 });

function observeReveals(root = document) {
  root.querySelectorAll('.reveal:not(.show)').forEach(el => observer.observe(el));
}
observeReveals();

// ===== Load destinations from backend =====
async function loadDestinations() {
  const grid = document.getElementById('destGrid');
  if (!grid) return;

  try {
    const res = await fetch(`${API}/packages`);
    if (!res.ok) throw new Error('Failed to load destinations');
    const packages = await res.json();

    if (!packages.length) {
      grid.innerHTML = `<p class="center" style="color:var(--muted);grid-column:1/-1;">No destinations added yet.</p>`;
      return;
    }

    grid.innerHTML = packages.map(p => `
      <div class="dest-card reveal">
        <div class="bg" style="background-image:linear-gradient(160deg, rgba(20,40,60,0.2), rgba(10,25,40,0.5)), url('${escapeAttr(p.imageUrl)}');background-size:cover;background-position:center;background-color:#2b5a7a;"></div>
        <div class="overlay"></div>
        <div class="info">
          ${p.tag ? `<span class="tag">${escapeHtml(p.tag)}</span>` : ''}
          <h3>${escapeHtml(p.title)}</h3>
          <p>${escapeHtml(p.description) || ''}</p>
          ${p.price ? `<p style="margin-top:6px;font-weight:700;color:var(--gold-light);">${escapeHtml(p.price)}</p>` : ''}
        </div>
      </div>
    `).join('');

    observeReveals(grid);
  } catch (err) {
    grid.innerHTML = `<p class="center" style="color:var(--muted);grid-column:1/-1;">Could not load destinations right now.</p>`;
  }
}
loadDestinations();

// ===== Inquiry form -> save to backend + open WhatsApp =====
const form = document.getElementById('inquiryForm');
if (form) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const name = document.getElementById('fName').value;
    const phone = document.getElementById('fPhone').value;
    const destination = document.getElementById('fDestination').value;
    const dates = document.getElementById('fDates').value;
    const message = document.getElementById('fMessage').value;

    const submitBtn = form.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending...';

    try {
      await fetch(`${API}/inquiries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, destination, dates, message })
      });
    } catch (err) {
      // backend may be offline — still proceed to WhatsApp
    }

    const text =
      `Hello Dream Adventure Tours GB, I'd like to inquire about a trip:\n` +
      `Name: ${name}\n` +
      `Phone: ${phone}\n` +
      `Destination: ${destination}\n` +
      `Travel Dates: ${dates || 'Not specified'}\n` +
      `Message: ${message || 'N/A'}`;

    window.open(`https://wa.me/923155662546?text=${encodeURIComponent(text)}`, '_blank');

    submitBtn.textContent = 'Sent ✓';
    form.reset();
    setTimeout(() => {
      submitBtn.disabled = false;
      submitBtn.textContent = originalText;
    }, 2500);
  });
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function escapeAttr(str) {
  return escapeHtml(str).replace(/'/g, '&#39;');
}

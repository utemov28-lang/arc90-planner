import { applyConfig } from '../config.js';
applyConfig();
const top = document.querySelector('.top');
const onScroll = () => top && top.classList.toggle('scrolled', scrollY > 8);
addEventListener('scroll', onScroll, { passive: true }); onScroll();
const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => {
  if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
}), { threshold: 0.12 }) : null;
document.querySelectorAll('.reveal').forEach((el) => io ? io.observe(el) : el.classList.add('in'));
const y = document.getElementById('year'); if (y) y.textContent = new Date().getFullYear();

// Простой JS для интерактивности
document.addEventListener('DOMContentLoaded', function() {
  console.log('NeuroFlow AI — готов к работе! 🚀');
  
  // Плавный скролл по якорям
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function(e) {
      e.preventDefault();
      const target = document.querySelector(this.getAttribute('href'));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
      }
    });
  });
});
const menuButton = document.querySelector('.menu-toggle');
const nav = document.querySelector('#nav');

menuButton?.addEventListener('click', () => {
  const isOpen = menuButton.getAttribute('aria-expanded') === 'true';
  menuButton.setAttribute('aria-expanded', String(!isOpen));
  menuButton.setAttribute('aria-label', isOpen ? 'Buka navigasi' : 'Tutup navigasi');
  nav?.classList.toggle('open', !isOpen);
});

nav?.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
  menuButton?.setAttribute('aria-expanded', 'false');
  menuButton?.setAttribute('aria-label', 'Buka navigasi');
  nav.classList.remove('open');
}));

const answerButtons = [...document.querySelectorAll('[data-answer]')];
const feedback = document.querySelector('.feedback');
answerButtons.forEach((button) => button.addEventListener('click', () => {
  const correct = button.dataset.answer === 'b';
  answerButtons.forEach((answer) => {
    answer.disabled = true;
    answer.classList.remove('correct', 'wrong');
  });
  button.classList.add(correct ? 'correct' : 'wrong');
  if (!correct) answerButtons.find((answer) => answer.dataset.answer === 'b')?.classList.add('correct');
  feedback.textContent = correct
    ? 'Betul! 2 ditambah 3 hasilnya 5. Mantap!'
    : 'Belum tepat. Console.WriteLine menampilkan hasil penjumlahannya, yaitu 5.';
  feedback.classList.add(correct ? 'correct-text' : 'wrong-text');
}));

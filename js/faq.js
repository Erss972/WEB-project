(function () {
  'use strict';

  const items = [...document.querySelectorAll('.faq__item')];
  const header = document.querySelector('.header');

  // В старых браузерах без группировки по name закрываем предыдущий ответ сами.
  items.forEach((item, index) => {
    const question = item.querySelector('summary');
    if (!('name' in item)) {
      question.addEventListener('click', () => {
        const previous = document.querySelector('.faq__item[open]');
        if (previous && previous !== item) previous.open = false;
      });
    }

    item.addEventListener('toggle', () => {
      if (!item.open) return;

      if (question.getBoundingClientRect().top < header.getBoundingClientRect().bottom) {
        question.scrollIntoView({ block: 'start' });
      }
    });

    question.addEventListener('keydown', event => {
      let next;
      switch (event.key) {
        case 'ArrowUp':
          next = (index + items.length - 1) % items.length;
          break;
        case 'ArrowDown':
          next = (index + 1) % items.length;
          break;
        case 'Home':
          next = 0;
          break;
        case 'End':
          next = items.length - 1;
          break;
        default:
          return;
      }
      event.preventDefault();
      items[next].querySelector('summary').focus();
    });
  });
})();

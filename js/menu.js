/**
 * The Halley Project - Language menu
 * The menu opens and closes on its own (<details>); this closes it with Escape, a click outside or when
 * the keyboard moves on to the rest of the page.
 */
(function() {
    'use strict';

    const menu = document.querySelector('.lang-menu');
    if (!menu) return;

    document.addEventListener('click', event => {
        if (menu.open && !menu.contains(event.target)) menu.open = false;
    });

    menu.addEventListener('focusout', event => {
        if (event.relatedTarget && !menu.contains(event.relatedTarget)) menu.open = false;
    });

    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && menu.open) {
            menu.open = false;
            menu.querySelector('summary').focus();
        }
    });
})();

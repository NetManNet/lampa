(function () {
    'use strict';

    if (window.plugin_my_filmix_focus) return;
    window.plugin_my_filmix_focus = true;

    var REAL = '.view--modss_online';

    Lampa.Listener.follow('full', function (e) {
        if (e.type !== 'complite') return;

        var card = e.data.movie;
        if ((card.source || e.object.source) !== 'filmix') return;

        var html = e.object.activity.render();
        var row = html.find('.full-start-new__buttons');
        if (!row.length) return;

        var pressed = false; // нажали на заглушку до загрузки MODS's
        var tries = 0;
        var timer;

        // Заглушка на месте будущей кнопки MODS's
        var stub = $('<div class="full-start__button selector my-stub">' +
            '<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="M7 4l13 8-13 8z"/></svg>' +
            '<span>MODS</span></div>');
        stub.on('hover:enter', function () {
            pressed = true;
            Lampa.Noty.show('Открою, как только загрузится');
        });

        function active() {
            return Lampa.Activity.active().activity === e.object.activity &&
                Lampa.Controller.enabled().name === 'full_start';
        }

        function focus(button) {
            if (!active()) return;
            Lampa.Controller.collectionSet(html);
            button.trigger('hover:focus'); // Lampa запоминает эту кнопку
            Lampa.Controller.collectionFocus(button[0], html);
        }

        // фокус можно забирать с заглушки, «Избранного» или когда его нет
        function free() {
            var now = row.find('.focus');
            return !now.length || now.is('.my-stub, .button--book');
        }

        function swap() {
            var real = row.find(REAL).not('.hide').first();
            if (!real.length) return false;
            var take = free();
            var run = pressed && active();
            stub.remove();
            if (take) focus(real);
            if (run) real.trigger('hover:enter');
            return true;
        }

        if (row.find(REAL).length) {
            if (free()) focus(row.find(REAL).first());
            return;
        }

        row.prepend(stub);
        setTimeout(function () {
            if (stub.parent().length && free()) focus(stub);
        }, 0);

        timer = setInterval(function () {
            if (swap()) return clearInterval(timer);
            // MODS's выключен или не ответил за 15 секунд
            if (++tries > 150) {
                clearInterval(timer);
                var take = row.find('.my-stub.focus').length;
                stub.remove();
                if (take) focus(row.find('.selector').not('.hide').first());
            }
        }, 100);
    });
})();

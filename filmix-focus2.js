(function () {
    'use strict';

    if (window.plugin_my_filmix_focus) return;
    window.plugin_my_filmix_focus = true;

    Lampa.Listener.follow('full', function (e) {
        if (e.type !== 'complite') return;

        var card = e.data.movie;
        if ((card.source || e.object.source) !== 'filmix') return;

        var html = e.object.activity.render();
        var row = html.find('.full-start-new__buttons');
        if (!row.length || row.find('.my-proxy').length) return;

        var STANDARD = '.my-proxy, .my-trailer, .button--play, .button--book, .button--reaction, ' +
            '.button--subscribe, .button--options, .view--torrent, .view--trailer';

        // Настоящая кнопка MODS's: по слову mods в надписи или коде, иначе любая нестандартная
        function real() {
            var all = html.find('.full-start__button').not('.my-proxy');
            var named = all.filter(function () {
                return /mods/i.test(this.outerHTML);
            });
            return (named.length ? named : all.not(STANDARD)).first();
        }

        var proxy = $('<div class="full-start__button selector my-proxy">' +
            '<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="M7 4l13 8-13 8z"/></svg>' +
            "<span>MODS's</span></div>");

        function send(event) {
            var button = real();
            if (button.length) return button.trigger(event);

            var play = row.find('.button--play').not('.hide');
            if (play.length) return play.trigger(event);

            var names = html.find('.full-start__button').not('.my-proxy').map(function () {
                return $(this).text().trim() || $(this).attr('class');
            }).get();
            Lampa.Noty.show('Кнопка не найдена. Есть: ' + names.join(', '), { time: 15000 });
        }

        proxy.on('hover:enter', function () { send('hover:enter'); });
        proxy.on('hover:long', function () { send('hover:long'); });
        row.prepend(proxy);

        // когда настоящая кнопка появилась в ряду, прячем её, остаётся наша
        function hideReal() {
            var button = real();
            if (button.length && !button.hasClass('hide') && button.closest(row).length) button.addClass('hide');
        }

        var watcher = new MutationObserver(hideReal);
        watcher.observe(row[0], { childList: true, subtree: true });
        hideReal();

        // если MODS's так и не появился (выключен), убираем свою кнопку
        setTimeout(function () {
            if (!real().length && row.find('.button--play').hasClass('hide')) proxy.remove();
        }, 15000);

        function focus() {
            if (Lampa.Activity.active().activity !== e.object.activity) return;
            if (Lampa.Controller.enabled().name !== 'full_start') return;
            var now = row.find('.focus');
            if (now.length && !now.hasClass('button--book')) return;
            proxy.trigger('hover:focus');
            Lampa.Controller.collectionFocus(proxy[0], html);
        }
        focus();
        setTimeout(focus, 50);
    });
})();

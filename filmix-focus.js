(function () {
    'use strict';

    if (window.plugin_my_filmix_focus) return;
    window.plugin_my_filmix_focus = true;

    Lampa.Listener.follow('full', function (e) {
        if (e.type !== 'complite') return;

        var card = e.data.movie;
        if ((card.source || e.object.source) !== 'filmix') return;

        var html = e.object.activity.render();
        var ours; // кнопка, на которую поставил фокус этот плагин

        function fix() {
            if (Lampa.Activity.active().activity !== e.object.activity) return;
            var controller = Lampa.Controller.enabled().name;
            if (controller !== 'full_start') return;

            var row = html.find('.full-start-new__buttons');
            var first = row.find('.full-start__button').filter(':visible').first()[0];
            var now = row.find('.focus')[0];
            if (!first || now === first) return;

            // двигаем только с «Избранного»: выбор пользователя не трогаем
            if (now && now !== ours && !$(now).hasClass('button--book')) return;

            ours = first;
            $(first).trigger('hover:focus'); // Lampa запоминает эту кнопку
            Lampa.Controller.collectionFocus(first, html);
        }

        // реагируем в тот же миг, когда фокус появляется на «Избранном»
        var row = html.find('.full-start-new__buttons')[0];
        if (row) {
            var watcher = new MutationObserver(fix);
            watcher.observe(row, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
            setTimeout(function () {
                watcher.disconnect();
            }, 2000);
        }
        fix();
    });
})();

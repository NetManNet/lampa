(function () {
    'use strict';

    if (window.plugin_my_filmix_to_tmdb) return;
    window.plugin_my_filmix_to_tmdb = true;

    var busy = false;

    function clean(text) {
        return String(text || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, '');
    }

    // Ищем фильм или сериал в TMDB по названию и году
    function find(card, ok, fail) {
        var tv = !!(card.name || card.original_name || card.number_of_seasons);
        var type = tv ? 'tv' : 'movie';
        var name = card.original_name || card.original_title || card.name || card.title;
        var year = parseInt(card.first_air_date || card.release_date || card.year, 10);
        if (!name) return fail();

        var url = Lampa.TMDB.api('search/' + type + '?query=' + encodeURIComponent(name) +
            '&api_key=' + Lampa.TMDB.key() + '&language=ru');

        new Lampa.Reguest().silent(url, function (found) {
            var match = ((found && found.results) || []).filter(function (item) {
                var same = [item.original_title, item.original_name, item.title, item.name].some(function (n) {
                    return n && clean(n) === clean(name);
                });
                var itemYear = parseInt(item.release_date || item.first_air_date, 10);
                return same && (!year || !itemYear || Math.abs(year - itemYear) <= 1);
            })[0];
            if (match) ok(match, type);
            else fail();
        }, fail);
    }

    function install() {
        var push = Lampa.Activity.push;

        Lampa.Activity.push = function (object) {
            var card = object && object.card;
            var fromFilmix = card && object.component === 'full' &&
                (card.source || object.source || Lampa.Storage.get('source', '')) === 'filmix';

            if (!fromFilmix || object.source === 'tmdb') return push.apply(this, arguments);
            if (busy) return;
            busy = true;

            var self = this;
            var from = Lampa.Activity.active();

            function done(page) {
                busy = false;
                // пока искали, пользователь ушёл на другой экран
                if (Lampa.Activity.active() !== from) return;
                push.call(self, page);
            }

            find(card, function (item, type) {
                item.source = 'tmdb';
                done({
                    url: '',
                    component: 'full',
                    id: item.id,
                    method: type,
                    card: item,
                    source: 'tmdb'
                });
            }, function () {
                Lampa.Noty.show('В TMDB не найдено, открываю карточку Filmix');
                done(object);
            });
        };
    }

    if (window.appready) install();
    else Lampa.Listener.follow('app', function (e) {
        if (e.type === 'ready') install();
    });
})();

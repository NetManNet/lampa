(function () {
    'use strict';

    if (window.plugin_my_tmdb_quality) return;
    window.plugin_my_tmdb_quality = true;

    var KEY = 'my_tmdb_quality';
    var cache = {}, waiting = {}, queue = [], running = 0;

    // та же плашка, что рисует сама Lampa
    function draw(el, text) {
        var view = $(el).find('.card__view');
        if (!text || !view.length || view.find('.card__quality').length) return;
        view.append($('<div class="card__quality"><div></div></div>').find('div').text(text).end());
    }

    // пустой ответ перепроверяем через 12 часов, найденное качество через 3 дня
    function fresh(item) {
        return item && Date.now() - item.time < (item.q ? 72 : 12) * 3600000;
    }

    function lookup(id, done) {
        var url = 'https://tmdb.' + Lampa.Manifest.cub_domain + '/3/movie/' + id +
            '?api_key=' + Lampa.TMDB.key() +
            '&append_to_response=content_ratings,release_dates,external_ids,keywords,alternative_titles,images' +
            '&language=ru';
        var request = new Lampa.Reguest();
        request.timeout(8000);
        request.native(url, function (data) {
            cache[id] = { q: (data && data.release_quality) || '', time: Date.now() };
            var ids = Object.keys(cache);
            if (ids.length > 600) delete cache[ids[0]];
            Lampa.Storage.set(KEY, cache);
            scan();
            done();
        }, done, false, { dataType: 'json' });
    }

    function pump() {
        while (running < 3 && queue.length) {
            running++;
            lookup(queue.shift(), function () {
                running--;
                pump();
            });
        }
    }

    function scan() {
        if (!Lampa.Storage.field('card_quality')) return;
        var active = Lampa.Activity.active() || {};

        $('.card').each(function () {
            var card = this.card_data;
            // только фильмы из TMDB, у сериалов Lampa качество не показывает
            if (!card || !card.id || card.name || card.original_name) return;
            if ((card.source || active.source) !== 'tmdb') return;

            if (fresh(cache[card.id])) return draw(this, cache[card.id].q);
            if (waiting[card.id]) return;
            waiting[card.id] = true;
            queue.push(card.id);
        });
        pump();
    }

    function start() {
        cache = Lampa.Storage.get(KEY, {}) || {};
        if (Array.isArray(cache)) cache = {};

        var timer;
        new MutationObserver(function () {
            if (timer) return;
            timer = setTimeout(function () {
                timer = null;
                scan();
            }, 500);
        }).observe(document.body, { childList: true, subtree: true });
        scan();
    }

    if (window.appready) start();
    else Lampa.Listener.follow('app', function (e) {
        if (e.type === 'ready') start();
    });
})();

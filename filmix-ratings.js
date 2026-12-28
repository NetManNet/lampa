(function () {
    'use strict';

    if (window.plugin_my_filmix_ratings) return;
    window.plugin_my_filmix_ratings = true;

    var KEY = 'my_filmix_ratings';
    var cache, queue = [], running = 0;

    function clean(text) {
        return String(text || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, '');
    }

    function draw(el, vote) {
        var view = $(el).find('.card__view');
        if (!vote || !view.length) return;
        var badge = view.find('.card__vote');
        if (!badge.length) badge = $('<div class="card__vote"></div>').appendTo(view);
        badge.text(vote);
    }

    function lookup(task, done) {
        var card = task.card;
        var tv = !!(card.name || card.original_name);
        var name = card.original_name || card.original_title || card.name || card.title;
        var year = parseInt(card.first_air_date || card.release_date || card.year, 10);
        var url = Lampa.TMDB.api('search/' + (tv ? 'tv' : 'movie') + '?query=' + encodeURIComponent(name) +
            '&api_key=' + Lampa.TMDB.key() + '&language=ru');

        new Lampa.Reguest().silent(url, function (found) {
            var match = ((found && found.results) || []).filter(function (item) {
                var same = [item.original_title, item.original_name, item.title, item.name].some(function (n) {
                    return n && clean(n) === clean(name);
                });
                var itemYear = parseInt(item.release_date || item.first_air_date, 10);
                return same && (!year || !itemYear || Math.abs(year - itemYear) <= 1);
            })[0];
            var vote = match && match.vote_average ? match.vote_average.toFixed(1) : '';
            cache[task.id] = vote;
            var ids = Object.keys(cache);
            if (ids.length > 600) delete cache[ids[0]];
            Lampa.Storage.set(KEY, cache);
            draw(task.el, vote);
            done();
        }, done);
    }

    // не больше трёх запросов одновременно
    function pump() {
        while (running < 3 && queue.length) {
            running++;
            lookup(queue.shift(), function () {
                running--;
                pump();
            });
        }
    }

    function handle(el) {
        var card = el.card_data;
        if (!card || el.my_rated) return;
        var active = Lampa.Activity.active();
        var source = card.source || (active && active.source);
        if (source !== 'filmix' || !(card.original_name || card.original_title || card.name || card.title)) return;

        el.my_rated = true;
        var id = 'f' + card.id;
        if (id in cache) return draw(el, cache[id]);
        queue.push({ el: el, card: card, id: id });
        pump();
    }

    function scan() {
        $('.card').each(function () {
            handle(this);
        });
    }

    function start() {
        cache = Lampa.Storage.get(KEY, {}) || {};
        if (Array.isArray(cache)) cache = {};
        var timer;
        new MutationObserver(function () {
            clearTimeout(timer);
            timer = setTimeout(scan, 200);
        }).observe(document.body, { childList: true, subtree: true });
        scan();
    }

    if (window.appready) start();
    else Lampa.Listener.follow('app', function (e) {
        if (e.type === 'ready') start();
    });
})();

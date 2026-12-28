(function () {
    'use strict';

    if (window.plugin_my_filmix_ratings) return;
    window.plugin_my_filmix_ratings = true;

    var KEY = 'my_filmix_ratings5';
    var cache, queue = [], running = 0, waiting = null;
    var stat = { cards: 0, asked: 0, filmix: 0, imdb: 0, vote: 0, drawn: 0, error: '' };

    function clean(text) {
        return String(text || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, '');
    }

    function draw(el, vote) {
        var view = $(el).find('.card__view');
        if (!vote || !view.length) return;
        var badge = view.find('.card__vote');
        if (!badge.length) badge = $('<div class="card__vote"></div>').appendTo(view);
        badge.text(vote);
        stat.drawn++;
    }

    // Filmix подключается MODS's не сразу
    function filmix() {
        var source = Lampa.Api.sources && Lampa.Api.sources.filmix;
        return source && source.full ? source : null;
    }

    function lookup(task, done) {
        var card = task.card;
        var finished = false;
        var timer = setTimeout(complete, 10000);

        function complete() {
            if (finished) return;
            finished = true;
            clearTimeout(timer);
            if (task.after) task.after();
            else draw(task.el, cache[task.id]);
            done();
        }

        function save(vote) {
            cache[task.id] = vote;
            var ids = Object.keys(cache);
            if (ids.length > 600) delete cache[ids[0]];
            Lampa.Storage.set(KEY, cache);
            complete();
        }

        // из Filmix берём imdb_id, по нему из TMDB точную оценку
        stat.asked++;
        try {
        filmix().full({
            source: 'filmix',
            id: card.id,
            method: card.type === 'tv' || card.name ? 'tv' : 'movie',
            card: card
        }, function (data) {
            stat.filmix++;
            var imdb = data && data.movie && data.movie.imdb_id;
            if (imdb) stat.imdb++;
            if (!imdb) return save('');

            var url = Lampa.TMDB.api('find/' + imdb + '?external_source=imdb_id&api_key=' + Lampa.TMDB.key());
            new Lampa.Reguest().silent(url, function (found) {
                var all = [].concat((found && found.movie_results) || [], (found && found.tv_results) || []);
                var vote = all[0] && all[0].vote_average;
                if (vote > 0) stat.vote++;
                save(vote > 0 ? vote.toFixed(1) : '');
            }, function () { stat.error = 'TMDB не ответил'; complete(); });
        }, function () { stat.error = 'Filmix не ответил'; complete(); });
        } catch (err) {
            stat.error = String(err && err.message || err);
            complete();
        }
    }

    // не больше четырёх запросов одновременно
    function pump() {
        if (queue.length && !filmix()) {
            if (!waiting) waiting = setTimeout(function () {
                waiting = null;
                pump();
            }, 1000);
            return;
        }
        while (running < 4 && queue.length) {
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
        stat.cards++;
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
        // временный отчёт на экране
        function report() {
            var sources = Lampa.Api.sources || {};
            var cards = $('.card').toArray().filter(function (el) { return el.card_data; });
            var first = cards.length ? cards[0].card_data : {};
            Lampa.Noty.show('Оценки v9: источники ' + Object.keys(sources).join('/') +
                '; постеров ' + cards.length + ', источник постера ' + first.source +
                '; запросов ' + stat.asked + ', ответов ' + stat.filmix + ', imdb ' + stat.imdb +
                ', оценок ' + stat.vote + ', нарисовано ' + stat.drawn +
                (stat.error ? '; ошибка: ' + stat.error : ''), { time: 20000 });
        }
        setTimeout(report, 8000);
        setTimeout(report, 40000);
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

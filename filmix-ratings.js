(function () {
    'use strict';

    if (window.plugin_my_filmix_ratings) return;
    window.plugin_my_filmix_ratings = true;

    var KEY = 'my_filmix_ratings10';
    var cache = {}, queue = [], running = 0;
    var stat = { seen: 0, asked: 0, answered: 0, drawn: 0, error: '' };

    function clean(text) {
        return String(text || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, '');
    }

    function draw(el, vote) {
        var view = $(el).find('.card__view');
        if (!vote || !view.length) return;
        var badge = view.find('.card__vote');
        if (!badge.length) badge = $('<div class="card__vote"></div>').appendTo(view);
        if (badge.text() === vote) return;
        badge.text(vote);
        stat.drawn++;
    }

    // Название и год берём с самого постера, данные карточки только если они есть
    function info(el) {
        var data = el.card_data || {};
        var title = data.title || data.name || $(el).find('.card__title').text().trim();
        var year = parseInt(data.release_date || data.first_air_date || $(el).find('.card__age').text(), 10);
        return { title: title, original: data.original_title || data.original_name, year: year || 0 };
    }

    function pick(results, film) {
        return (results || []).filter(function (item) {
            if (item.media_type === 'person') return false;
            var same = [item.title, item.name, item.original_title, item.original_name].some(function (n) {
                return n && (clean(n) === clean(film.title) || (film.original && clean(n) === clean(film.original)));
            });
            var year = parseInt(item.release_date || item.first_air_date, 10);
            return same && (!film.year || !year || Math.abs(film.year - year) <= 1);
        })[0];
    }

    function lookup(task, done) {
        stat.asked++;
        var url = Lampa.TMDB.api('search/multi?query=' + encodeURIComponent(task.film.original || task.film.title) +
            '&api_key=' + Lampa.TMDB.key() + '&language=ru');

        new Lampa.Reguest().silent(url, function (found) {
            stat.answered++;
            var match = pick(found && found.results, task.film);
            cache[task.id] = match && match.vote_average > 0 ? match.vote_average.toFixed(1) : '';
            var ids = Object.keys(cache);
            if (ids.length > 600) delete cache[ids[0]];
            Lampa.Storage.set(KEY, cache);
            scan(); // постер мог перерисоваться
            done();
        }, function () {
            stat.error = 'TMDB не ответил';
            done();
        });
    }

    var waiting = {};

    // не больше двух запросов одновременно
    function pump() {
        while (running < 2 && queue.length) {
            running++;
            lookup(queue.shift(), function () {
                running--;
                pump();
            });
        }
    }

    function scan() {
        var active = Lampa.Activity.active();
        if (!active || active.source !== 'filmix') return;

        $('.card').each(function () {
            var film = info(this);
            if (!film.title) return;
            stat.seen++;
            var id = clean(film.title) + '_' + film.year;
            if (id in cache) return draw(this, cache[id]);
            if (waiting[id]) return;
            waiting[id] = true;
            queue.push({ id: id, film: film });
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

        // временный отчёт на экране
        setTimeout(function () {
            Lampa.Noty.show('Оценки v10: постеров ' + $('.card').length + ', замечено ' + stat.seen +
                ', запросов ' + stat.asked + ', ответов ' + stat.answered + ', нарисовано ' + stat.drawn +
                (stat.error ? '; ' + stat.error : ''), { time: 20000 });
        }, 30000);
    }

    if (window.appready) start();
    else Lampa.Listener.follow('app', function (e) {
        if (e.type === 'ready') start();
    });
})();

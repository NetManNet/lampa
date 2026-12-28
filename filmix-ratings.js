
(function () {
    'use strict';

    if (window.plugin_my_filmix_ratings) return;
    window.plugin_my_filmix_ratings = true;

    var KEY = 'my_filmix_ratings14';
    var cache = {}, queue = [], running = 0;
    var stat = { seen: 0, asked: 0, answered: 0, drawn: 0, spare: 0, error: '' };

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
            if (match && match.vote_average > 0) store(task.id, match.vote_average.toFixed(1));
            else if (task.card) {
                spare.push(task);
                fromFilmix();
            } else store(task.id, '');
            scan();
            done();
        }, function () {
            stat.error = 'TMDB не ответил';
            done();
        });
    }

    var waiting = {};

    // Запасные оценки из Filmix: строго по одной, чтобы он успевал отвечать
    var spare = [], busy = false, fails = 0;

    function store(id, vote) {
        cache[id] = vote;
        var ids = Object.keys(cache);
        if (ids.length > 600) delete cache[ids[0]];
        Lampa.Storage.set(KEY, cache);
    }

    // Filmix, затем КиноПоиск, затем IMDb
    function backup(movie) {
        var list = [['FX ', movie.vote_average], ['КП ', movie.kp_rating], ['IMDb ', movie.imdb_rating]];
        for (var i = 0; i < list.length; i++) {
            var n = parseFloat(list[i][1]);
            if (n > 0) return list[i][0] + n.toFixed(1);
        }
        return '';
    }

    function fromFilmix() {
        var source = Lampa.Api.sources && Lampa.Api.sources.filmix;
        var active = Lampa.Activity.active();

        // в открытой карточке не мешаем, после 5 неудач подряд прекращаем
        if (busy || fails >= 5 || !spare.length || !source || !source.full ||
            !active || active.component === 'full') return;

        busy = true;
        var task = spare.shift();
        var finished = false;
        var timer = setTimeout(function () { finish(null); }, 10000);

        function finish(movie) {
            if (finished) return;
            finished = true;
            clearTimeout(timer);
            if (movie) {
                fails = 0;
                var vote = backup(movie);
                store(task.id, vote);
                stat.spare++;
                scan();
            } else fails++;

            setTimeout(function () {
                busy = false;
                fromFilmix();
            }, 700);
        }

        try {
            source.full({
                source: 'filmix',
                id: task.card.id,
                method: task.card.type === 'tv' || task.card.name ? 'tv' : 'movie',
                card: task.card
            }, function (data) { finish(data && data.movie); }, function () { finish(null); });
        } catch (err) {
            finish(null);
        }
    }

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
            queue.push({ id: id, film: film, card: this.card_data && this.card_data.id ? this.card_data : null });
        });

        pump();
        fromFilmix();
    }

    function start() {
        cache = Lampa.Storage.get(KEY, {}) || {};
        if (Array.isArray(cache)) cache = {};

        // оценки из открытой карточки запоминаем для постера
        Lampa.Listener.follow('full', function (e) {
            if (e.type !== 'complite') return;
            var movie = e.data && e.data.movie;
            if (!movie || (movie.source || e.object.source) !== 'filmix') return;
            var year = parseInt(movie.release_date || movie.first_air_date, 10) || 0;
            var id = clean(movie.title || movie.name) + '_' + year;
            var vote = backup(movie);
            // оценку TMDB (просто цифра) не заменяем
            if (vote && !/^[0-9]/.test(cache[id] || '')) store(id, vote);
        });

        Lampa.Listener.follow('activity', function () {
            setTimeout(scan, 700);
        });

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

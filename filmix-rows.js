(function () {
    'use strict';

    if (window.plugin_my_filmix_rows) return;
    window.plugin_my_filmix_rows = true;

    var KEY = 'my_filmix_rows';

    // order: порядок названий, hidden: выключенные, known: все встреченные
    function load() {
        var d = Lampa.Storage.get(KEY, {}) || {};
        return { order: d.order || [], hidden: d.hidden || [], known: d.known || [] };
    }

    function save(d) {
        Lampa.Storage.set(KEY, d);
    }

    function sorted(titles, d) {
        function rank(title) {
            var i = d.order.indexOf(title);
            if (i >= 0) return i;
            // пока порядок не задан, новинки идут первыми
            return /новинк/i.test(title) ? -1 : 1000;
        }
        return titles.map(function (t, i) { return { t: t, i: i }; }).sort(function (a, b) {
            return rank(a.t) - rank(b.t) || a.i - b.i;
        }).map(function (x) { return x.t; });
    }

    function arrange(rows) {
        if (!Array.isArray(rows)) return rows;
        var d = load();
        var titles = rows.map(function (r) { return r.title; });
        titles.forEach(function (t) {
            if (t && d.known.indexOf(t) < 0) d.known.push(t);
        });
        save(d);

        var order = sorted(titles, d);
        return rows.slice().sort(function (a, b) {
            return order.indexOf(a.title) - order.indexOf(b.title);
        }).filter(function (r) {
            return d.hidden.indexOf(r.title) < 0;
        });
    }

    function install() {
        var main = Lampa.Api.main;

        Lampa.Api.main = function (params, oncomplete, onerror) {
            if (!params || params.source !== 'filmix') return main.apply(this, arguments);

            var next;
            function deliver(ok, fail) {
                return function (rows) {
                    var list = arrange(rows);
                    // вся порция выключена: берём следующую
                    if (Array.isArray(list) && !list.length && next) return next(deliver(ok, fail), fail);
                    ok(list);
                };
            }

            var call = main.call(this, params, deliver(oncomplete, onerror), onerror);
            if (typeof call !== 'function') return call;
            next = call;
            return function (ok, fail) {
                call(deliver(ok, fail), fail);
            };
        };
    }

    function editor() {
        var controller = Lampa.Controller.enabled().name;

        function back() {
            Lampa.Controller.toggle(controller);
        }

        function list() {
            var d = load();
            var titles = sorted(d.known, d);
            if (!titles.length) {
                Lampa.Noty.show('Сначала откройте главную Filmix и пролистайте её вниз');
                return;
            }
            Lampa.Select.show({
                title: 'Ряды Filmix',
                items: titles.map(function (t, i) {
                    return { title: (i + 1) + '. ' + t, subtitle: d.hidden.indexOf(t) < 0 ? 'Включён' : 'Выключен', name: t };
                }),
                onSelect: function (item) { actions(item.name); },
                onBack: back
            });
        }

        function actions(name) {
            var off = load().hidden.indexOf(name) >= 0;
            Lampa.Select.show({
                title: name,
                items: [
                    { title: 'Поднять выше', move: -1 },
                    { title: 'Опустить ниже', move: 1 },
                    { title: 'В самый верх', top: true },
                    { title: off ? 'Включить' : 'Выключить', toggle: true }
                ],
                onSelect: function (action) {
                    var d = load();
                    var order = sorted(d.known, d);
                    var i = order.indexOf(name);
                    if (action.toggle) {
                        d.hidden = d.hidden.filter(function (t) { return t !== name; });
                        if (!off) d.hidden.push(name);
                    } else {
                        var to = action.top ? 0 : Math.max(0, Math.min(order.length - 1, i + action.move));
                        order.splice(i, 1);
                        order.splice(to, 0, name);
                    }
                    d.order = order;
                    save(d);
                    list();
                },
                onBack: list
            });
        }

        list();
    }

    function settings() {
        Lampa.SettingsApi.addComponent({
            component: 'my_filmix_rows',
            name: 'Ряды Filmix',
            icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h16"/></svg>'
        });
        Lampa.SettingsApi.addParam({
            component: 'my_filmix_rows',
            param: { name: 'my_filmix_rows_open', type: 'button' },
            field: { name: 'Настроить порядок и видимость', description: 'После изменений откройте главную заново' },
            onChange: editor
        });
    }

    function start() {
        install();
        settings();
    }

    if (window.appready) start();
    else Lampa.Listener.follow('app', function (e) {
        if (e.type === 'ready') start();
    });
})();

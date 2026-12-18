/**
 * Scripted checks for the test page. Open test/index.html?test (or
 * ?old&test for the 0.1.0 script); results appear in the log and in
 * window.testResult.
 *
 * Taps are simulated with the event order iOS Safari sends. This checks the
 * plugin's logic against Matomo's jQuery UI; it does not replace a check in
 * real iOS Safari.
 */
(function () {
    'use strict';

    var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

    function el(sel) { return typeof sel === 'string' ? document.querySelector(sel) : sel; }

    function point(target) {
        var r = target.getBoundingClientRect();
        return { x: r.left + Math.min(10, r.width / 2), y: r.top + r.height / 2 };
    }

    function dispatchSequence(target, pointerType, events) {
        var p = point(target);
        var base = { bubbles: true, cancelable: true, composed: true, clientX: p.x, clientY: p.y, view: window };
        var notCancelled = true;
        events.forEach(function (type) {
            var ev = type.indexOf('pointer') === 0
                ? new PointerEvent(type, Object.assign({}, base, { pointerType: pointerType, pointerId: 7, isPrimary: true }))
                : new MouseEvent(type, Object.assign({}, base, { detail: /down|up|click/.test(type) ? 1 : 0 }));
            var r = target.dispatchEvent(ev);
            if (type === 'click') { notCancelled = r; }
        });
        return notCancelled;
    }

    function tap(sel) {
        return dispatchSequence(el(sel), 'touch', [
            'pointerover', 'pointerenter', 'pointerdown', 'pointerup', 'pointerout', 'pointerleave',
            'mouseover', 'mousemove', 'mousedown', 'mouseup', 'click'
        ]);
    }

    function mouseHover(sel) {
        dispatchSequence(el(sel), 'mouse', ['pointerover', 'pointerenter', 'mouseover', 'mousemove']);
    }

    function mouseClick(sel) {
        return dispatchSequence(el(sel), 'mouse', ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']);
    }

    function keyboardClick(sel) {
        return el(sel).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 }));
    }

    function visibleTooltip() {
        var t = Array.prototype.find.call(document.querySelectorAll('.ui-tooltip'), function (e) {
            return getComputedStyle(e).display !== 'none';
        });
        if (!t) { return null; }
        var r = t.getBoundingClientRect();
        return {
            text: t.textContent.trim(),
            onScreen: r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight
        };
    }

    var results = [];
    function check(name, ok, detail) {
        results.push({ name: name, ok: !!ok, detail: detail });
    }

    async function reset() {
        tap(document.querySelector('p')); // tap elsewhere closes
        await sleep(30);
        $('.ui-tooltip').remove();
        if (location.hash) { history.replaceState(null, '', location.pathname + location.search); }
        await sleep(30);
    }

    async function tapTwiceCase(name, sel, expectHash) {
        await reset();
        var first = tap(sel);
        await sleep(60);
        var tip = visibleTooltip();
        check(name + ': first tap blocks action', first === false);
        check(name + ': first tap shows tooltip on screen', tip && tip.onScreen, tip);
        if (expectHash) {
            var second = tap(sel);
            await sleep(60);
            check(name + ': second tap runs action', second === true);
        }
    }

    async function run() {
        await tapTwiceCase('visits log link', '#logLink', '#nav-log-link');
        await tapTwiceCase('visits log icon', '#logIcon');
        await tapTwiceCase('plain text with title', '#logText');
        await tapTwiceCase('real-time icon', '#liveIcon');
        await tapTwiceCase('real-time link', '#liveLink', '#nav-live-link');

        await reset();
        tap('#logLink');
        await sleep(60);
        tap(document.querySelector('h2'));
        await sleep(60);
        check('tap elsewhere closes tooltip', !visibleTooltip());

        await reset();
        tap('#logIcon');
        await sleep(60);
        tap('#logLink');
        await sleep(60);
        var t = visibleTooltip();
        check('tap on another target switches tooltip', t && /Page title/.test(t.text) && t.onScreen, t);

        await reset();
        var before = +$('#count').text();
        var widget = tap('#widgetButton');
        await sleep(60);
        check('dashboard widget button: single tap works', widget === true && +$('#count').text() === before + 1);

        await reset();
        tap('#logIcon');
        await sleep(60);
        check('keyboard/VoiceOver click (detail 0) is not blocked', keyboardClick('#logLink') === true);

        await reset();
        mouseHover('#logLink');
        await sleep(60);
        var hoverTip = visibleTooltip();
        check('mouse hover still shows tooltip', !!hoverTip, hoverTip);
        check('mouse click is not blocked', mouseClick('#logLink') === true);

        await reset();
        var passed = results.filter(function (r) { return r.ok; }).length;
        window.testResult = { passed: passed, failed: results.length - passed, results: results };
        $('#log').text(results.map(function (r) { return (r.ok ? 'PASS ' : 'FAIL ') + r.name; }).join('\n')
            + '\n\n' + passed + '/' + results.length + ' passed');
    }

    if (/[?&]test\b/.test(location.search)) {
        window.addEventListener('load', function () { setTimeout(run, 200); });
    }
})();

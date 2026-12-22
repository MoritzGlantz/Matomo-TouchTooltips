/**
 * TouchTooltips – tap to show Matomo tooltips on touch devices.
 *
 * First tap on an element with a tooltip shows the tooltip and blocks the
 * element's action. A second tap on the same element runs the action.
 * Tapping anywhere else closes the tooltip. Mouse, pen and keyboard input
 * are not changed.
 *
 * Only the tooltips of the Live plugin (visits log, visitor profile and
 * real-time widget) are handled. Matomo attaches the tooltip widget to every
 * dashboard widget too, and changing those would make every button with a
 * title need two taps.
 *
 * Taps are recognised from touch events. iOS Safari leaves out the click when
 * the hover it emulates makes something appear, as the visits log widget does
 * with its profile link. The click handler is only a fallback.
 *
 * @license GPL v3 or later
 */
(function (window, document) {
    'use strict';

    var $ = window.jQuery;

    if (!$ || !$.ui || !$.ui.tooltip || !window.PointerEvent) {
        return;
    }

    var TAP_MAX_MOVE = 10; // px
    var TAP_MAX_TIME = 500; // ms, longer is a long press
    var LATE_CLICK = 1000; // ms, how long after a handled tap its click may come
    var SCROLL_PAUSE = 80; // ms, a touch this soon after scrolling stops the scroll

    var lastPointerType = null;
    var pointerIsDown = false;
    var lastScroll = -Infinity;
    var handledTaps = []; // taps whose click the browser may still send
    var cancelTouch = null; // stops following the current touch
    var armed = null; // element whose tooltip a tap opened, see arm()

    function isTouch() {
        return lastPointerType === 'touch';
    }

    function getInstance(node) {
        try {
            return $(node).tooltip('instance');
        } catch (e) {
            return undefined;
        }
    }

    /**
     * Tooltip hosts set up by the Live plugin: the real-time widget list
     * (#visitsLive), its visits (li.visit) and initializeVisitorActions()
     * in the visits log and visitor profile.
     */
    function isLiveHost(host, instance) {
        return host.id === 'visitsLive'
            || String(instance.options.items).indexOf('visitorLogIconWithDetails') !== -1;
    }

    function hasTooltipContent($target) {
        return !!(
            $target.attr('title')
            || $target.data('ui-tooltip-title')
            || $target.data('ui-tooltip-id')
            || $target.hasClass('visitorLogIconWithDetails')
        );
    }

    function isOpen(found) {
        var id = $(found.el).data('ui-tooltip-id');
        return !!(id && document.getElementById(id));
    }

    /**
     * Find the element whose tooltip a tap on `node` would show, and the
     * element the jQuery UI tooltip widget is attached to.
     */
    function findTooltip(node) {
        for (var host = node; host && host.nodeType === 1; host = host.parentElement) {
            var instance = getInstance(host);

            if (!instance || instance.options.disabled || !isLiveHost(host, instance)) {
                continue;
            }

            var $target = $(node).closest(instance.options.items, host);

            if (!$target.length) {
                // Already open (e.g. from focus): jQuery UI has removed the title.
                $target = $(node).closest('[aria-describedby]', host).filter(function () {
                    return !!$(this).data('ui-tooltip-id');
                }).first();
            }

            if (!$target.length && $(host).is(instance.options.items)) {
                $target = $(host); // tooltip attached to the element itself
            }

            if ($target.length && hasTooltipContent($target)) {
                return { el: $target[0], host: host };
            }
        }

        return null;
    }

    function close(found) {
        if (!getInstance(found.host)) {
            return; // widget was destroyed, e.g. after a real-time refresh
        }

        var event = $.Event('mouseleave');
        event.target = event.currentTarget = found.el;
        $(found.host).tooltip('close', event);
    }

    /** Forget the tapped element and return it. */
    function disarm() {
        var current = armed;
        armed = null;

        if (current && current.observer) {
            current.observer.disconnect();
        }

        return current;
    }

    function closeArmed() {
        var current = disarm();

        if (current) {
            close(current);
        }
    }

    /**
     * Open the tooltip at a point on the page.
     * @return {boolean} whether the tooltip is open now
     */
    function openTooltip(found, point) {
        var $host = $(found.host);
        var show = $host.tooltip('option', 'show');

        // If focus already started opening it (with a delay), start over.
        if ($(found.el).data('ui-tooltip-id')) {
            close(found);
        }

        var event = $.Event('mouseover');
        event.target = event.currentTarget = found.el;
        event.pageX = point.pageX;
        event.pageY = point.pageY;

        $host.tooltip('option', 'show', false); // no hover delay on tap
        try {
            $host.tooltip('open', event);
        } finally {
            $host.tooltip('option', 'show', show);
        }

        if (!isOpen(found)) {
            return false; // e.g. no content
        }

        // With `track: true` jQuery UI only positions the tooltip on mousemove,
        // which a tap never sends. Matomo's CSS keeps tooltips at -28000px
        // until then, so place it at the tap point here.
        $(document.getElementById($(found.el).data('ui-tooltip-id')))
            .position($.extend({}, $host.tooltip('option', 'position'), { of: event }));

        return true;
    }

    /** What the tooltip of an element says, to recognise it after a refresh. */
    function getLabel(el) {
        return $(el).attr('title') || $(el).data('ui-tooltip-title') || $(el).children('ul').html() || '';
    }

    /**
     * Open the tooltip and remember its element, so that the next tap on it
     * runs the action.
     */
    function arm(found, point) {
        var label = getLabel(found.el);

        if (!openTooltip(found, point)) {
            return false;
        }

        var offset = $(found.el).offset();
        armed = {
            el: found.el,
            host: found.host,
            dx: point.pageX - offset.left,
            dy: point.pageY - offset.top
        };

        // Each refresh of the real-time widget replaces all its visits, which
        // closes the tooltip. Open it again on the new copy of the element.
        var visit = $(found.el).closest('#visitsLive li.visit')[0];

        if (visit && visit.id && window.MutationObserver) {
            armed.visitId = visit.id;
            armed.index = $(visit).find('*').index(found.el);
            armed.label = label;
            armed.observer = new MutationObserver(restoreAfterRefresh);
            armed.observer.observe(visit.parentNode, { childList: true });
        }

        return true;
    }

    function restoreAfterRefresh() {
        if (!armed || armed.el.isConnected) {
            return;
        }

        var old = disarm();
        var visit = document.getElementById(old.visitId);
        var $all = $(visit).find('*');
        var matches = function () {
            return this.tagName === old.el.tagName && getLabel(this) === old.label;
        };
        var el = $all.eq(old.index).filter(matches)[0] || $all.filter(matches)[0];
        var found = el && findTooltip(el);

        if (found && found.el === el) {
            var offset = $(el).offset();
            arm(found, { pageX: offset.left + old.dx, pageY: offset.top + old.dy });
        }
    }

    /**
     * Handle a tap on `node`.
     * @return {string|null} 'opened' if the tap opened a tooltip and must do
     *   nothing else, 'run' if it must run the action, null if it isn't ours
     */
    function handleTap(node, point) {
        try {
            var found = findTooltip(node);

            if (!found) {
                return null;
            }

            var isSecondTap = armed && armed.el === found.el && isOpen(armed);

            closeArmed();

            if (isSecondTap) {
                return 'run';
            }

            return arm(found, point) ? 'opened' : null;
        } catch (e) {
            return null; // never block a tap because of an error here
        }
    }

    /** Whether a click belongs to a tap that was already handled on touchend. */
    function isLateClick(event) {
        handledTaps = handledTaps.filter(function (tap) {
            return Date.now() - tap.time < LATE_CLICK;
        });

        for (var i = 0; i < handledTaps.length; i++) {
            if (Math.abs(handledTaps[i].x - event.clientX) <= TAP_MAX_MOVE
                && Math.abs(handledTaps[i].y - event.clientY) <= TAP_MAX_MOVE
            ) {
                handledTaps.splice(i, 1);
                return true;
            }
        }

        return false;
    }

    function runAction(node) {
        if (typeof node.click === 'function') {
            node.click();
        } else { // SVG elements
            node.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
        }
    }

    function trackPointer(event) {
        lastPointerType = event.pointerType;
    }

    document.addEventListener('pointerover', trackPointer, true);

    document.addEventListener('pointerdown', function (event) {
        trackPointer(event);
        pointerIsDown = true;

        if (!isTouch() || !armed) {
            return;
        }

        var inArmed = armed.el.isConnected && armed.el.contains(event.target);
        var inTooltip = $(event.target).closest('.ui-tooltip').length > 0;

        if (!inArmed && !inTooltip) {
            closeArmed();
        }
    }, true);

    document.addEventListener('scroll', function (event) {
        lastScroll = event.timeStamp;
    }, { capture: true, passive: true });

    document.addEventListener('touchstart', function (event) {
        // Touches simulated by assistive technology come without a pointerdown.
        var isReal = pointerIsDown;
        pointerIsDown = false;

        if (cancelTouch) {
            cancelTouch(); // a second finger, or a touch that never ended
        }

        if (!isReal || !isTouch() || event.touches.length !== 1
            || event.timeStamp - lastScroll < SCROLL_PAUSE
            || $(event.target).closest('input, select, textarea, label').length
        ) {
            return;
        }

        // Listen on the target, not on the document: if a refresh removes it
        // during the tap, its touchend no longer reaches the document.
        var target = event.target;
        var start = event.touches[0];
        var startTime = event.timeStamp; // not Date.now(): handlers run late on a busy page

        function hasMoved(touch) {
            return Math.abs(touch.clientX - start.clientX) > TAP_MAX_MOVE
                || Math.abs(touch.clientY - start.clientY) > TAP_MAX_MOVE;
        }

        function stop() {
            target.removeEventListener('touchmove', onMove, true);
            target.removeEventListener('touchend', onEnd, true);
            target.removeEventListener('touchcancel', stop, true);
            cancelTouch = null;
        }

        function onMove(moveEvent) {
            if (hasMoved(moveEvent.changedTouches[0])) {
                stop();
            }
        }

        function onEnd(endEvent) {
            stop();

            var touch = endEvent.changedTouches[0];

            if (hasMoved(touch) || endEvent.timeStamp - startTime > TAP_MAX_TIME) {
                return;
            }

            var node = target.isConnected ? target : document.elementFromPoint(touch.clientX, touch.clientY);
            var result = node && handleTap(node, touch);

            if (result && endEvent.cancelable) {
                endEvent.preventDefault(); // no emulated mouse events and click
            } else if (result) {
                // iOS Safari doesn't wait for a busy page: the emulated mouse
                // events, and perhaps a click, are already on their way.
                handledTaps.push({ x: touch.clientX, y: touch.clientY, time: Date.now() });
            }

            if (result === 'run') {
                runAction(node);
            }
        }

        target.addEventListener('touchmove', onMove, { capture: true, passive: true });
        target.addEventListener('touchend', onEnd, { capture: true, passive: false });
        target.addEventListener('touchcancel', stop, true);
        cancelTouch = stop;
    }, { capture: true, passive: true });

    // Fallback for taps not handled above, for example when the browser moves
    // a tap just beside a link onto the link.

    // Stop the emulated mouseover from opening the tooltip with its hover
    // delay. The click handler below opens it instead.
    document.addEventListener('mouseover', function (event) {
        if (isTouch() && findTooltip(event.target)) {
            event.stopImmediatePropagation();
        }
    }, true);

    document.addEventListener('click', function (event) {
        // detail is 0 for clicks from the keyboard, assistive technology and
        // scripts. Those run the action straight away.
        if (!isTouch() || event.detail === 0) {
            return;
        }

        if (isLateClick(event) || handleTap(event.target, event) === 'opened') {
            event.preventDefault();
            event.stopImmediatePropagation();
        }
    }, true);

    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
            closeArmed();
        }
    }, true);
})(window, document);

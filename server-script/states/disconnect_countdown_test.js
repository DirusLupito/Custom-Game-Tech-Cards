// Headless checks of playing.js's disconnect countdown (#1367): the seconds
// left that control_state carries, and the state after the time runs out.
//
//   server --headless --content-dev --state disconnect_countdown_test --disconnect-countdown-case <case>
//
// Each case lands a small game, ranked unless it says otherwise: army A with
// two fake players, armies B and C with one each. It waits for the disconnect watch, then drops players.
// Each prints "DISCONNECT_COUNTDOWN_TEST <case> PASS" or "... FAIL <why>", then exits.
var console = require('console'); // temporary workaround
var env = require('env');
var server = require('server');
var sim = require('sim');
var playing = require('states/playing');
var _ = require('thirdparty/lodash');

var COMMANDER = '/pa/units/commanders/imperial_delta/imperial_delta.json';

var system = {
    name: 'Disconnect Countdown Test',
    planets: [{
        name: 'Disconnect Countdown Test Planet',
        mass: 1000,
        position: [20000, 0],
        velocity: [0, 158.114],
        generator: { seed: 1367, radius: 200, heightRange: 25, biomeScale: 1, waterHeight: 50, temperature: 0, biome: 'sandbox' }
    }]
};

function simArmy(name, colorIndex) {
    return {
        name: name, ai: false, alliance_group: 0, econ_rate: 1, personality: {},
        primary_color: [50 * colorIndex, 100, 200], secondary_color: [200, 100, 50 * colorIndex]
    };
}

var sent = [];
var clients = {};

// The seconds left a client gets in its hello now.
function helloFigure() {
    return playing.getClientState(clients.c1).disconnect_time_left_s;
}

function fakeClient(id) {
    var client = { id: id, name: id, connected: true, message: function () {}, incrementStatistic: function () {} };
    clients[id] = client;
    return client;
}

function controlStates() {
    return _.pluck(_.filter(sent, function (m) { return m.message_type === 'control_state'; }), 'payload');
}

function lastSent() {
    return _.last(controlStates());
}

function later(seconds, fn) {
    setTimeout(fn, seconds * 1000);
}

// Stops _.now(), which playing.js shares, so the figures a case reads are exact
// and it waits on no real time. The disconnect timers still run on real time.
var frozenNow;
function freezeClock() {
    frozenNow = _.now();
    _.now = function () { return frozenNow; };
}

function advance(seconds) {
    frozenNow += seconds * 1000;
}

// Lands the game and calls ready() once the disconnect watch is on. budgets
// gives each army's ranked disconnect budget in seconds, by index; null lands
// an unranked game.
function startGame(budgets, ready) {
    var broadcast = server.broadcast;
    server.broadcast = function (msg) {
        sent.push(JSON.parse(JSON.stringify(msg)));
        return broadcast.apply(server, arguments);
    };

    _.forEach(['A', 'B', 'C'], function (name, index) { sim.armies.push(simArmy(name, index + 1)); });
    var armies = _.map([0, 1, 2], function (index) {
        return { id: 'army_' + index, index: index, sim: sim.armies[index], desc: { name: 'Army ' + index }, players: [], ai: [], commanders: [] };
    });
    var players = {};
    _.forEach([['a1', 0, [0, 0, 210]], ['a2', 0, [0, 20, 208]], ['b1', 1, [0, 0, -210]], ['c1', 2, [210, 0, 0]]], function (p) {
        players[p[0]] = { client: fakeClient(p[0]), army: armies[p[1]], spawn: { planet_index: 0, location: p[2] }, commander: COMMANDER };
    });

    var diplomaticStates = {};
    _.forEach(armies, function (army) {
        diplomaticStates[army.id] = {};
        _.forEach(armies, function (other) {
            if (other !== army)
                diplomaticStates[army.id][other.id] = { state: 'hostile', mutable: false };
        });
    });

    sim.paused = false;
    playing.enter({ game_options: {}, ranked: budgets !== null, players: players, armies: armies, diplomaticStates: diplomaticStates });
    _.forEach(budgets, function (budget, index) { armies[index].rankedTimeoutRemaining = budget; });

    var poll = function () {
        if (clients.a1.onDisconnect)
            return ready(armies[0]);
        later(0.25, poll);
    };
    poll();
}

function drop(id) {
    clients[id].connected = false;
    clients[id].onDisconnect();
}

function back(id) {
    clients[id].connected = true;
    server.onConnect(clients[id], true);
}

function surrender(id) {
    server.handlers.surrender({ message_type: 'surrender', client: clients[id], response_key: 1, payload: {} });
}

function resumeByHand(id) {
    server.handlers.control_sim({ message_type: 'control_sim', client: clients[id], response_key: 1, payload: { paused: false } });
}

// Drops a player with the disconnect timer cut to one second, for the
// unranked timeout (TEAM_DISCONNECT_TIMEOUT, 600 s) that a case can't set.
function dropWithShortTimer(id) {
    var delay = _.delay;
    _.delay = function (fn) { return delay(fn, 1000); };
    try {
        drop(id);
    } finally {
        _.delay = delay;
    }
}

var cases = {
    // A surrenders while B is away (#1661): the game stays paused for B.
    surrender_other_away: function (done) {
        startGame([100, 100], function () {
            drop('b1');
            var before = controlStates().length;
            surrender('a1');
            surrender('a2');
            var since = controlStates().slice(before);
            if (_.any(since, function (control) { return control.paused === false; }))
                return done('a control_state said paused: false while B was away: ' + JSON.stringify(_.pluck(since, 'paused')));
            done(sim.paused ? '' : 'the surrender resumed the game while B was away');
        });
    },
    // The surrender's self-destruct waits for the pause to lift: A is defeated
    // once B is back and the game resumes.
    surrender_applies_on_resume: function (done) {
        startGame([100, 100], function (armyA) {
            drop('b1');
            surrender('a1');
            surrender('a2');
            back('b1');
            later(3, function () {
                if (sim.paused)
                    return done('the game did not resume when B came back');
                done(armyA.defeated ? '' : 'A was not defeated after the game resumed');
            });
        });
    },
    // A's whole team gone and its budget out while B is still away: one
    // control_state at the expiry, and none says the game runs.
    whole_team_expiry_other_away: function (done) {
        startGame([1, 100], function () {
            drop('b1');
            drop('a1');
            drop('a2');
            var before = controlStates().length;
            later(2, function () {
                var since = controlStates().slice(before);
                if (_.any(since, function (control) { return control.paused === false; }))
                    return done('a control_state said paused: false while B was away: ' + JSON.stringify(_.pluck(since, 'paused')));
                if (since.length !== 1)
                    return done(since.length + ' control_state messages at the expiry, not 1');
                done(sim.paused ? '' : 'the game runs while B is away');
            });
        });
    },
    // A disconnect sends the budget's seconds; a hello later gets a fresh figure;
    // a reconnect sends null.
    countdown_sent: function (done) {
        startGame([100], function () {
            freezeClock();
            drop('a1');
            var first = lastSent();
            if (!first || first.disconnect_time_left_s !== 100)
                return done('the disconnect sent ' + JSON.stringify(first && first.disconnect_time_left_s));
            advance(2.2);
            var left = helloFigure();
            if (left !== 97.8)
                return done('a hello 2.2 s later got ' + left);
            back('a1');
            var after = lastSent();
            done(after.disconnect_time_left_s === null ? '' : 'the reconnect sent ' + after.disconnect_time_left_s);
        });
    },
    // The client adds the figure to its own clock, so a later figure must not
    // give a later deadline: the popup's seconds would step up.
    deadline_steady: function (done) {
        startGame([100], function () {
            freezeClock();
            drop('a1');
            var first = lastSent().disconnect_time_left_s;
            advance(0.3);
            var second = helloFigure();
            var shift = (300 + second * 1000) - first * 1000;
            done(shift === 0 ? '' : 'a hello 0.3 s later moved the deadline ' + shift + ' ms later (' + first + ' then ' + second + ')');
        });
    },
    // A reconnect keeps what is left of the budget: the next disconnect counts
    // down from there.
    reconnect_keeps_budget: function (done) {
        startGame([100], function () {
            freezeClock();
            drop('a1');
            advance(30);
            back('a1');
            drop('a1');
            var left = lastSent().disconnect_time_left_s;
            done(left === 70 ? '' : 'the second disconnect sent ' + left + ', not 70');
        });
    },
    // Two armies away: the figure is the time left of the first to time out,
    // whichever went first.
    two_armies_away: function (done) {
        startGame([100, 30], function () {
            freezeClock();
            drop('a1');
            advance(10);
            drop('b1');
            var both = lastSent().disconnect_time_left_s;
            if (both !== 30)
                return done('with A (90 s left) and B (30 s left) away the figure is ' + both + ', not 30');
            back('b1');
            var a = lastSent().disconnect_time_left_s;
            done(a === 90 ? '' : 'with only A away the figure is ' + a + ', not 90');
        });
    },
    // Unranked expiry with A's teammate still in: no self-destruct, and the
    // figure goes back to null. (The game staying paused is #1671.)
    unranked_expiry_with_teammate: function (done) {
        startGame(null, function (armyA) {
            dropWithShortTimer('a1');
            later(2, function () {
                if (_.any(armyA.commanders, function (commander) { return commander.dead; }))
                    return done('the expiry self-destructed A with a2 still in');
                var sentFigure = lastSent().disconnect_time_left_s;
                if (sentFigure !== null)
                    return done('the expiry sent ' + sentFigure + ', not null');
                var left = helloFigure();
                done(left === null ? '' : 'a hello after the expiry got ' + left);
            });
        });
    },
    // Unranked: a player resumes by hand while B is away, then A surrenders.
    // The surrender must not pause the game again.
    unranked_surrender_after_manual_resume: function (done) {
        startGame(null, function () {
            drop('b1');
            if (!sim.paused)
                return done('the disconnect did not pause the game');
            resumeByHand('c1');
            if (sim.paused)
                return done('the resume by hand did not resume the game');
            var before = controlStates().length;
            surrender('a1');
            surrender('a2');
            var since = controlStates().slice(before);
            if (_.any(since, function (control) { return control.paused === true; }))
                return done('the surrender sent paused: true: ' + JSON.stringify(_.pluck(since, 'paused')));
            done(sim.paused ? 'the surrender paused the game again' : '');
        });
    },
    // Unranked: a disconnect pauses and sends the fixed timeout's seconds.
    unranked_countdown: function (done) {
        startGame(null, function () {
            freezeClock();
            drop('a1');
            var control = lastSent();
            if (!control.paused)
                return done('the disconnect did not pause the game');
            done(control.disconnect_time_left_s === 600 ? '' : 'the disconnect sent ' + control.disconnect_time_left_s + ', not 600');
        });
    },
    // Leaving the state stops the timers: no self-destruct and no control_state
    // after it.
    exit_clears_timers: function (done) {
        startGame([1], function (armyA) {
            drop('a1');
            drop('a2');
            playing.exit();
            var before = controlStates().length;
            later(2, function () {
                if (_.any(armyA.commanders, function (commander) { return commander.dead; }))
                    return done('the timer self-destructed A after the exit');
                var since = controlStates().length - before;
                done(since === 0 ? '' : since + ' control_state messages after the exit');
            });
        });
    },
    // The budget runs out with A's other player still in: the game must not sit
    // paused with no countdown (the popup would show 0 until a reconnect).
    expiry_with_teammate: function (done) {
        startGame([1], function () {
            drop('a1');
            later(2, function () {
                var left = helloFigure();
                if (sim.paused && !left)
                    return done('paused with no countdown after the time ran out: the figure is ' + JSON.stringify(left));
                var control = lastSent();
                if (control.paused !== sim.paused)
                    return done('the last control_state says paused ' + control.paused + ', the sim ' + sim.paused);
                done('');
            });
        });
    }
};

function finish(name, failure) {
    console.log('DISCONNECT_COUNTDOWN_TEST ' + name + (failure ? ' FAIL ' + failure : ' PASS'));
    server.exit();
}

function run(name) {
    var test = cases[name];
    if (!test) {
        console.error('DISCONNECT_COUNTDOWN_TEST unknown case ' + name + '; cases: ' + _.keys(cases).join(', '));
        server.exit();
        return;
    }
    later(60, function () { finish(name, 'timed out'); });
    test(function (failure) { finish(name, failure); });
}

exports.url = 'coui://ui/main/game/live_game/live_game.html';
exports.enter = function () {
    server.maxClients = 0;
    server.beacon = undefined;

    // No flag runs no case: run() lists the cases instead.
    var name = env[env.indexOf('--disconnect-countdown-case') + 1];

    sim.systemName = system.name;
    sim.planets = system.planets;
    sim.paused = true;
    sim.create();
    if (sim.ready)
        run(name);
    else {
        var utils = require('utils');
        utils.pushCallback(sim, 'onReady', function (onReady) {
            sim.onReady.pop();
            run(name);
            return onReady;
        });
    }
};

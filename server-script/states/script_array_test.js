// Headless checks of the server's script arrays (sim.planets, sim.armies, ...):
// what their native methods do with objects that are not their own elements,
// and with indices past the end (#2306, #2307).
//
//   server --headless --content-dev --state script_array_test --script-array-case <case>
//
// Each case runs before the sim is created and prints
// "SCRIPT_ARRAY_TEST <case> PASS" or "... FAIL <why>", then exits.
var console = require('console'); // temporary workaround
var env = require('env');
var server = require('server');
var sim = require('sim');
var _ = require('thirdparty/lodash');

function planet(name, seed) {
    return {
        name: name,
        mass: 1000,
        position: [20000, 0],
        velocity: [0, 158.114],
        generator: { seed: seed, radius: 200, heightRange: 25, biomeScale: 1, waterHeight: 50, temperature: 0, biome: 'sandbox' }
    };
}

function addArmy() {
    sim.armies.push({
        name: 'A', ai: false, alliance_group: 0, econ_rate: 1, personality: {},
        primary_color: [50, 100, 200], secondary_color: [200, 100, 50]
    });
    return sim.armies[sim.armies.length - 1];
}

// '' when fn throws a TypeError, else what it did.
function typeErrorFrom(fn) {
    try {
        var result = fn();
        return 'returned ' + JSON.stringify(result);
    } catch (e) {
        return e instanceof TypeError ? '' : 'threw ' + e;
    }
}

var cases = {
    // indexOf and lastIndexOf give -1 for anything but one of the array's elements.
    index_of_foreign: function () {
        var army = addArmy();
        if (sim.armies.indexOf(army) !== 0 || sim.armies.lastIndexOf(army) !== 0)
            return 'an army is not found in its own array';
        var foreign = [{}, Object.getPrototypeOf(army), sim.planets];
        for (var i = 0; i < foreign.length; ++i) {
            if (sim.armies.indexOf(foreign[i]) !== -1)
                return 'indexOf found foreign object ' + i;
            if (sim.armies.lastIndexOf(foreign[i]) !== -1)
                return 'lastIndexOf found foreign object ' + i;
        }
        return '';
    },
    // lastIndexOf gives an element's index from the start, as JavaScript's does, and -1
    // for an object that isn't in the array.
    last_index_of: function () {
        var armies = [addArmy(), addArmy()];
        for (var i = 0; i < armies.length; ++i) {
            var index = sim.armies.lastIndexOf(armies[i]);
            if (index !== i)
                return 'lastIndexOf gave ' + index + ' for army ' + i;
        }
        var absent = [sim.armies.lastIndexOf({}), server.clients.lastIndexOf({}), server.clients.lastIndexOf(armies[0])];
        return _.isEqual(absent, [-1, -1, -1]) ? '' : 'lastIndexOf gave ' + absent + ' for absent objects';
    },
    // Writes to server.clients are ignored, and leave no property behind.
    clients_read_only: function () {
        server.clients.length = 2;
        if (server.clients.length !== 0)
            return 'the length is ' + server.clients.length + ', not 0';
        server.clients[0] = {};
        return server.clients[0] === undefined ? '' : 'server.clients[0] reads back ' + JSON.stringify(server.clients[0]);
    },
    // Strict mode code gets no exception from them either.
    clients_read_only_strict: function () {
        'use strict';
        try {
            server.clients.length = 2;
            server.clients[0] = {};
        } catch (e) {
            return 'threw ' + e;
        }
        return server.clients.length === 0 && server.clients[0] === undefined ? '' : 'a write to server.clients took effect';
    },
    // Nor does a write past the end of another read-only array leave a property.
    read_only_past_end: function () {
        addArmy();
        sim.armies[1] = {};
        if (sim.armies.length !== 1)
            return 'the length is ' + sim.armies.length + ', not 1';
        return sim.armies[1] === undefined ? '' : 'sim.armies[1] reads back ' + JSON.stringify(sim.armies[1]);
    },
    // An element's method called on another object throws a TypeError.
    foreign_receiver: function () {
        var army = addArmy();
        var finalizeEconomy = army.finalizeEconomy;
        if (typeof finalizeEconomy !== 'function')
            return 'army.finalizeEconomy is ' + typeof finalizeEconomy;
        var foreign = [{}, Object.getPrototypeOf(army)];
        for (var i = 0; i < foreign.length; ++i) {
            var failure = typeErrorFrom(function () { return finalizeEconomy.call(foreign[i]); });
            if (failure)
                return 'finalizeEconomy on foreign object ' + i + ' ' + failure;
        }
        try {
            finalizeEconomy.call(army);
        } catch (e) {
            return 'finalizeEconomy on its own army threw ' + e;
        }
        return '';
    },
    // A planet removed by shrinking the array reads as gone, without an error.
    removed_element: function () {
        sim.planets = [planet('P0', 1), planet('P1', 2)];
        var removed = sim.planets[1];
        sim.planets = [planet('P0', 1)];
        var valid;
        try {
            valid = removed.valid;
        } catch (e) {
            return 'reading a removed planet threw ' + e;
        }
        return valid === undefined ? '' : 'a removed planet reads valid = ' + valid;
    },
    // The sim object's own accessors are not element accessors: they work on sim.
    sim_accessors: function () {
        try {
            if (typeof sim.initDropletTest !== 'function')
                return 'sim.initDropletTest is ' + typeof sim.initDropletTest;
            var before = sim.navDebugEnabled;
            if (typeof before !== 'boolean')
                return 'sim.navDebugEnabled is ' + typeof before;
            sim.navDebugEnabled = !before;
            if (sim.navDebugEnabled !== !before)
                return 'writing sim.navDebugEnabled did not change it';
            sim.navDebugEnabled = before;
        } catch (e) {
            return 'threw ' + e;
        }
        return '';
    },
    // Assigning at the length, or past it, is skipped by the array: its length and
    // elements stay as they were. V8 then stores an ordinary property on the array
    // object, as for any out-of-range index.
    set_past_end: function () {
        sim.planets = [planet('P0', 1)];
        sim.planets[1] = planet('P1', 2);
        sim.planets[5] = planet('P5', 3);
        if (sim.planets.length !== 1)
            return 'the length is ' + sim.planets.length + ', not 1';
        return sim.planets[0].name === 'P0' ? '' : 'the first planet is now ' + sim.planets[0].name;
    }
};

exports.url = 'coui://ui/main/game/live_game/live_game.html';
exports.enter = function () {
    server.maxClients = 0;
    server.beacon = undefined;

    // No flag runs no case: it lists the cases instead.
    var name = env[env.indexOf('--script-array-case') + 1];
    var test = cases[name];
    if (!test)
        console.error('SCRIPT_ARRAY_TEST unknown case ' + name + '; cases: ' + _.keys(cases).join(', '));
    else {
        var failure = test();
        console.log('SCRIPT_ARRAY_TEST ' + name + (failure ? ' FAIL ' + failure : ' PASS'));
    }
    server.exit();
};

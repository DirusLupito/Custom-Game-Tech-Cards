// Headless check of a server that builds a game, destroys it and builds another,
// as the lobby does when the system changes (#2344).
//
//   server --headless --content-dev --state rebuilt_game_test --rebuilt-game-case <case>
//
// Prints "REBUILT_GAME_TEST <case> PASS" or "... FAIL <why>", then exits. A use of
// the destroyed game's memory ends the run only on an AddressSanitizer server
// (server_asan); a release server can pass in spite of one.
var console = require('console'); // temporary workaround
var env = require('env');
var server = require('server');
var sim = require('sim');
var utils = require('utils');
var _ = require('thirdparty/lodash');

function planets(seed) {
    return [{
        name: 'Rebuilt Game Test Planet',
        mass: 1000,
        position: [20000, 0],
        velocity: [0, 158.114],
        generator: { seed: seed, radius: 200, heightRange: 25, biomeScale: 1, waterHeight: 50, temperature: 0, biome: 'sandbox' }
    }];
}

var cases = {
    // The first game has no AI, as in the lobby, so the second game's AI is the
    // first to load the neural nets.
    ai_in_second_game: function (done) {
        var games = 0;
        utils.pushCallback(sim, 'onReady', function (onReady) {
            if (++games === 1) {
                sim.shutdown(false);
                sim.planets = planets(2);
                sim.create();
                return onReady;
            }
            // Returns once the AI's brain is built.
            sim.armies.push({
                name: 'AI', ai: true, alliance_group: 0, econ_rate: 1, personality: {},
                primary_color: [50, 100, 200], secondary_color: [200, 100, 50]
            });
            done(sim.armies.length === 1 ? '' : 'the second game has ' + sim.armies.length + ' armies, not 1');
            return onReady;
        });
        sim.paused = true;
        sim.planets = planets(1);
        sim.create();
    }
};

function finish(name, failure) {
    console.log('REBUILT_GAME_TEST ' + name + (failure ? ' FAIL ' + failure : ' PASS'));
    server.exit();
}

exports.url = 'coui://ui/main/game/live_game/live_game.html';
exports.enter = function () {
    server.maxClients = 0;
    server.beacon = undefined;

    // No flag runs no case: it lists the cases instead.
    var name = env[env.indexOf('--rebuilt-game-case') + 1];
    var test = cases[name];
    if (!test) {
        console.error('REBUILT_GAME_TEST unknown case ' + name + '; cases: ' + _.keys(cases).join(', '));
        server.exit();
        return;
    }
    setTimeout(function () { finish(name, 'timed out'); }, 60 * 1000);
    test(function (failure) { finish(name, failure); });
};

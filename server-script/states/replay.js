var console = require('console'); // temporary workaround
var main = require('main');
var server = require('server');
var sim = require('sim');
var utils = require('utils');
var _ = require('thirdparty/lodash');

var replay_file_info;

var cleanup = [];

var playing = false;
var players = {};
var armies = [];
var diplomaticStates = {};

// Answers with vision_bits so the client's vision picker shows the server's grant (#782). This state
// is reached only by a server started into it (`--state replay`); nothing in these scripts enters it.
// Replays loaded with --load-replay, local ones included, go load_save -> playing with view_replay
// set, and playing_shared answers change_vision_flags there.
function playerMsg_changeVisionFlags(msg) {
    var flags = msg.payload.vision_flags;
    if (!flags)
        return;

    sim.armies.setVisionBits(msg.client, flags);
    msg.client.message({
        message_type: 'vision_bits',
        payload: sim.armies.getVisionBits(msg.client)
    });
}


exports.url = 'coui://ui/main/game/live_game/live_game.html';
exports.enter = function (data, info) {

    replay_data = data.replay_data;
    replay_file_info = info;

    utils.pushCallback(server, 'onConnect', function (onConnect, client, reconnect) {

        client.giveFullVision();

        if (!main.keep_alive) {
            setInterval(function () {
                if (!server.connected) {
                    server.exit();
                }
            }, 1000);
        }

        return onConnect;
    });
    cleanup.push(function () {
        server.onConnect.pop();
    });

    var removeHandlers = server.setHandlers({
        change_vision_flags: playerMsg_changeVisionFlags
    });
    cleanup.push(removeHandlers);

    return data;
};

exports.exit = function(newState) {
    _.forEachRight(cleanup, function(c) { c(); });
    cleanup = [];
    return true;
};

var console = require('console');
var main = require('main');
var server_utils = require('server_utils');
var utils = require('utils');
var _ = require('thirdparty/lodash');
var commander_manager = require('lobby/commander_manager');

var cleanup = [];
var UPLOAD_TIMEOUT = 120 * 1000;

exports.url = 'coui://ui/main/game/new_game/new_game.html';

function stopWaiting() {
    _.forEachRight(cleanup, function(remove) { remove(); });
    cleanup = [];
}

function abort(owner, reason) {
    stopWaiting();
    server.rejectClient(owner, reason);
    server.exit();
}

function openLobby(owner, uploaded) {
    try {
        if (uploaded) {
            commander_manager.update();
        }
        _.forEach(['lobby', 'landing', 'playing', 'game_over'], function(name) {
            var state = main.loadState(name);
            if (!state || typeof state.enter !== 'function') {
                throw new Error('Could not load server state ' + name);
            }
        });
        main.setState(main.states.lobby, owner);
    } catch (error) {
        console.error('Server script bootstrap failed: ' + error);
        abort(owner, 'Could not load the game scripts.');
        return;
    }
    if (uploaded) {
        owner.message({
            message_type: 'mount_mod_file_data',
            payload: server.getModsPayload()
        });
    }
}

exports.enter = function(owner) {
    var clientData;
    try {
        clientData = JSON.parse(owner.data);
    } catch (error) {
        console.error('Could not read the lobby owner data: ' + error);
    }
    if (!clientData || typeof clientData.upload_server_mods !== 'boolean') {
        abort(owner, 'Missing server mod upload setting.');
        return;
    }
    if (!clientData.upload_server_mods) {
        openLobby(owner, false);
        return;
    }

    server.beacon = undefined;
    server.maxClients = 1;
    var token;
    var timeout = setTimeout(function() {
        abort(owner, 'Timed out waiting for server mods.');
    }, UPLOAD_TIMEOUT);
    cleanup.push(function() { clearTimeout(timeout); });

    utils.pushCallback(owner, 'onDisconnect', function() {
        console.log('Lobby owner disconnected during server mod upload.');
        stopWaiting();
        server.exit();
    });
    cleanup.push(function() { owner.onDisconnect.pop(); });

    cleanup.push(server.setHandlers({
        mod_data_available: function(msg) {
            if (token) {
                return server.respond(msg).fail('Server mod upload already in progress.');
            }
            token = server_utils.authorizeModUpload(msg, owner.id);
            if (token) {
                cleanup.push(function() { server.resetModUpdateAuthToken(); });
            } else if (msg.client === owner) {
                abort(owner, 'Could not authorize the server mod upload.');
            }
        },
        mod_data_updated: function(msg) {
            if (msg.client !== owner || !token || !msg.payload || msg.payload.auth_token !== token) {
                console.error('Ignoring unexpected server mod upload completion.');
                return;
            }
            openLobby(owner, true);
        }
    }));
};

exports.exit = function() {
    stopWaiting();
    return true;
};

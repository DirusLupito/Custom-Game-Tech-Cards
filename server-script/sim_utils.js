var console = require('console'); // temporary workaround
var Q = require('thirdparty/q');
var _ = require('thirdparty/lodash');
var env = require('env');

// Flat (slab) planets are off unless the server runs with --flat-maps
// (libs/planet/flat_maps_option.h; a client passes it to its local server).
exports.flatMapsEnabled = env.indexOf('--flat-maps') >= 0;

exports.MAX_PLANETS = 16;

function validatePlanet(planet)
{
    if (!planet.position)
    {
        if (!_.has(planet, 'position_x') || !_.has(planet, 'position_y'))
            return "No position";
        planet.position = [planet.position_x, planet.position_y];
    }

    if (!planet.velocity)
    {
        if (!_.has(planet, 'velocity_x') || !_.has(planet, 'velocity_y'))
            return "No velocity";
        planet.velocity = [planet.velocity_x, planet.velocity_y];
    }

    if (!planet.generator)
    {
        if (!planet.planet)
            return "No generator or planet";

        planet.generator = planet.planet
    }

    if (planet.generator.shape === 'flat' && !exports.flatMapsEnabled)
        return "This server does not support flat planets (it runs without --flat-maps)";

    //normalize generator values
    function normalizeNumber(val, min, max, dflt) {
        if (typeof val == 'number')
            return Math.min(Math.max(val, min), max);
        return dflt;
    }

    planet.generator.seed = normalizeNumber(planet.generator.seed, 0, Number.MAX_VALUE, 12345);
    planet.generator.heightRange = normalizeNumber(planet.generator.heightRange, 0, 100, 50);
    planet.generator.biomeScale = normalizeNumber(planet.generator.biomeScale, 0, 100, 50);
    planet.generator.waterHeight = normalizeNumber(planet.generator.waterHeight, 0, 100, 50);
    planet.generator.waterDepth = normalizeNumber(planet.generator.waterDepth, 0, 100, 0);
    planet.generator.temperature = normalizeNumber(planet.generator.temperature, 0, 100, 50);
    planet.generator.metalDensity = normalizeNumber(planet.generator.metalDensity, 0, 100, 50);
    planet.generator.metalClusters = normalizeNumber(planet.generator.metalClusters, 0, 100, 50);
    if (planet.generator.biome === "moon")
        planet.generator.waterHeight = -1;
    // flat planets: a width x length slab (metres) whose top face sits at the radius
    if (planet.generator.shape === 'flat') {
        planet.generator.width = normalizeNumber(planet.generator.width, 200, 20000, 2 * (planet.generator.radius || 700));
        planet.generator.length = normalizeNumber(planet.generator.length, 200, 20000, 2 * (planet.generator.radius || 700));
        // how a symmetric flat planet copies its generating half
        if (['mirror_x', 'mirror_y', 'rotate_180'].indexOf(planet.generator.flatSymmetry) < 0)
            planet.generator.flatSymmetry = 'rotate_180';
    }

    var d = Q.defer();

    file.load('/pa/terrain/' + planet.generator.biome + '.json', function(data) {
        var data = JSON.parse(data);
        if (typeof data.radius_range === "undefined")
            data.radius_range = [100, 1300]; // default value

        planet.generator.radius = normalizeNumber(planet.generator.radius, data.radius_range[0], data.radius_range[1],
                (data.radius_range[0] + data.radius_range[1]) / 2.0);

        d.resolve(true);
    });

    return d;
}

// The planet's radius as a "how big is this planet" number: generator.radius on
// a sphere; on a flat planet the radius of a sphere with the same surface area,
// sqrt(width * length / (4 pi)).
exports.planetSizeRadius = function(generator) {
    if (generator.shape === 'flat')
        return Math.sqrt((generator.width * generator.length) / (4 * Math.PI));
    return generator.radius;
};

exports.validateSystemConfig = function(systemConfig) {
    var planets = systemConfig.planets;
    if (!planets || !planets.length)
        return "No planets.";

    if (planets.length > exports.MAX_PLANETS)
        return "Too many planets.  (Current limit = " + exports.MAX_PLANETS + ")";

    var hasStartingPlanet = false;
    for (var p = 0; p < planets.length; ++p)
    {
        if (planets[p].starting_planet)
        {
            hasStartingPlanet = true;
            break;
        }
    }
    if (!hasStartingPlanet)
        return "No starting planets.";

    var validationPromises = [];

    for (var p = 0; p < planets.length; ++p)
    {
        var retVal = validatePlanet(planets[p]);
        if (_.isString(retVal))
            return "Planet " + p + " invalid: " + retVal;
        else
            validationPromises.push(retVal);
    }

    return Q.all(validationPromises).then( function() {
        var starting_planets = 0;
        for (var p = 0; p < planets.length; ++p) {
            if (!!planets[p].starting_planet)
                starting_planets++;
        }

        if (starting_planets < 1)
            planets[0].starting_planet = true;

        systemConfig.planets = planets;
    });
};

exports.waitUntil = function(time) {
    var result = Q.defer();
    var maybeResolve = function() {
        var now = sim.time;
        if (now >= time)
            result.resolve();
        else
            setTimeout(maybeResolve, (time - now) * 1000);
    };
    maybeResolve();
    return result.promise;
};

exports.waitForSeconds = function(duration) {
    return exports.waitUntil(sim.time + duration);
};

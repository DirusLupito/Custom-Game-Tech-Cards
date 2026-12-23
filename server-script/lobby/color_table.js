var console = require('console'); // temporary workaround
var _ = require('thirdparty/lodash');

function rgbToHsv( r,g,b )
{
    r = r / 255;
    g = g / 255;
    b = b / 255;
    var minRGB = Math.min( r,g, b );
    var maxRGB = Math.max( r,g,b );
    var v = maxRGB;
    var delta = maxRGB - minRGB;
    var s = v ? delta / v : 0;
    var h;
    if (maxRGB == minRGB) {
        h = 0;
    } else {
        switch( maxRGB ) {
            case r: h = ( g - b ) / delta + ( g < b ? 6 : 0 ); break;
            case g: h = ( b - r ) / delta + 2; break;
            case b: h = ( r - g ) / delta + 4; break;
        }
        h = h / 6 * 360;
    }
    return { h: h, s: s, v: v };
}

function shvColourSort(colours) {
    var result = _.sortBy(colours, function(colour) {
        var hsv = rgbToHsv(colour[0], colour[1], colour[2] );
        var sort = hsv.s.toString(16) + hsv.h.toString(16) + hsv.v.toString(16);
        return sort;
    })
    return result;
}

var Brown = [142, 107, 68];
var ChocolateSpice = [74, 43, 0];
var SaddleBrown = [139, 69, 19];
var Red = [255, 0, 0];
var DarkRed = [128, 0, 0];
var BloodOrange = [161, 59, 59];
var Orange = [255, 120, 47];
var Yellowish = [255, 200, 0];
var Gold = [139, 128, 0];
var Yellow = [255, 255, 0];
var Cyan = [0, 255, 255];
var Aquamarine = [127, 255, 212];

var DarkGray = [75, 75, 75];
var Gray = [124, 124, 124];
var MediumGray = [166, 166, 166];
var Violet = [128, 0, 255];
var PurpleCandy = [104, 62, 112];

var Azure = [0, 128, 255];             
var FadedBlue = [54, 78, 102];          
var MediumBlue = [51, 151, 197];        
var PowderBlue = [176,224,230];
var MediumPurple = [147, 122, 219];
var Teal = [0, 128, 128];
var CamoGreen = [72, 89, 61];
var DarkGreen = [0, 128, 0];
var LightSeaGreen = [32, 178, 170];
var MediumSpringGreen = [0, 250, 154];
var LawnGreen = [124, 252, 0];
var YellowGreen = [150, 195, 48];
var Khaki = [240, 230, 140];
var PeachPuff = [255, 218, 185];
var LightPink = [255, 182, 193];
var Salmon = [250, 128, 114];
var Tomato = [255, 99, 71];
var MediumVioletRed = [199, 21, 133];
var Magenta = [255, 0, 255];
var HotPink = [255, 105, 180];
var PaleBlue = [181, 200, 254];
var PalePink = [254, 177, 254];
var PaleLime = [220, 254, 193];
var GrayLilac = [156, 140, 169];
var LightGray = [200,200,200];


var CSS3x11colours = [ Brown, ChocolateSpice, SaddleBrown, Red, DarkRed, BloodOrange, Orange, Yellowish, Gold, Yellow, Cyan, Aquamarine, DarkGray, Gray, MediumGray, Violet, PurpleCandy, Azure, MediumBlue, PowderBlue, MediumPurple, FadedBlue, Teal, CamoGreen, DarkGreen, LightSeaGreen, MediumSpringGreen, LawnGreen, YellowGreen, Khaki, PeachPuff, LightPink, Salmon, Tomato, MediumVioletRed, Magenta, HotPink, PaleBlue, PalePink, PaleLime, GrayLilac ];

var brightnessAdjustment = 14/16;

CSS3x11colours = _.map(CSS3x11colours,function(colour) {

    var r = colour[0];
    var g = colour[1];
    var b = colour[2];

    if ( r == 255 || g == 255 || b == 255 ) {
        r = Math.round(r * brightnessAdjustment);
        g = Math.round(g * brightnessAdjustment);
        b = Math.round(b * brightnessAdjustment);
    }

    return [r, g, b];
});


//var colours = shvColourSort(uberColours.concat(CSS3x11colours));

var colours = CSS3x11colours;

exports.data = _.map(colours, function(colour) {
    var result = { primary: colour, secondary: colours };
    return result;
});

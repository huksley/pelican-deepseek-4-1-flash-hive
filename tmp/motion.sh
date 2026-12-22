#!/bin/bash
# motion.sh <deg> <out.png> <x> <y> <w> <h> <zoom>  — merged scene with crank frozen at <deg>, pedals counter-rotated
D=$1; shift
CSS="#bike-crank{transform:rotate(${D}deg)!important} #bike-pedal-near{transform:rotate(-${D}deg)!important} #bike-crank>g:not(#bike-pedal-near){transform:rotate(-${D}deg)!important} #bike-wheel-rear,#bike-wheel-front,#bike-crank,#bike-pedal-near,#bike-crank>*{animation:none!important} #pelican-on-a-bicycle *{animation:none!important}"
EXTRA_CSS="$CSS" node tmp/crop.mjs index.html "$@"

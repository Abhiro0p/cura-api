#!/bin/bash
# Wrapper for AppImage-extracted CuraEngine
DIR="/home/abhi/curaApi/extraction_root"
export LD_LIBRARY_PATH="$DIR:$LD_LIBRARY_PATH"
# Use the bundled loader to avoid interpreter issues
LOADER="$DIR/runtime/default/lib64/ld-linux-x86-64.so.2"
ENGINE="$DIR/CuraEngine"

# Set search path for definitions and extruders
export CURA_ENGINE_SEARCH_PATH="$DIR/share/cura/resources/definitions:$DIR/share/cura/resources/extruders"

if [ "$1" == "--version" ]; then
    # CuraEngine doesn't have --version, but it prints version in help
    $LOADER --library-path "$DIR" "$ENGINE" help 2>&1 | grep "Cura_SteamEngine version"
else
    exec $LOADER --library-path "$DIR" "$ENGINE" "$@"
fi

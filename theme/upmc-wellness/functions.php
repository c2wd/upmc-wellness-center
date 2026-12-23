<?php
/**
 * UPMC Wellness theme setup.
 *
 * @package upmc-wellness
 */

defined( 'ABSPATH' ) || exit;

/** Cache-bust built assets by modification time. */
function upmc_wellness_asset_version( $path ) {
	$file = get_theme_file_path( $path );
	return file_exists( $file ) ? (string) filemtime( $file ) : wp_get_theme()->get( 'Version' );
}

/** Alternate homepages have their own layout, stylesheet and script: 'day', 'say' or none. */
function upmc_wellness_alt() {
	if ( is_page_template( 'homepage-alt' ) ) {
		return 'day';
	}
	if ( is_page_template( 'homepage-alt-2' ) ) {
		return 'say';
	}
	if ( is_page_template( 'homepage-alt-3' ) ) {
		return 'tour';
	}
	return is_page_template( 'homepage-alt-4' ) ? 'first' : '';
}

add_filter(
	'body_class',
	function ( $classes ) {
		$alt = upmc_wellness_alt();
		if ( $alt ) {
			$classes[] = 'is-' . $alt;
		} elseif ( is_front_page() ) {
			$classes[] = 'has-hero';
		}
		return $classes;
	}
);

add_action(
	'after_setup_theme',
	function () {
		add_theme_support( 'editor-styles' );
		add_editor_style( array( 'assets/css/main.css', 'assets/css/day.css', 'assets/css/say.css', 'assets/css/tour.css', 'assets/css/first.css', 'assets/css/editor.css' ) );
	}
);

add_action(
	'init',
	function () {
		register_block_pattern_category( 'upmc-wellness', array( 'label' => __( 'UPMC Wellness', 'upmc-wellness' ) ) );
	}
);

add_action(
	'wp_enqueue_scripts',
	function () {
		wp_enqueue_style( 'upmc-wellness', get_theme_file_uri( 'assets/css/main.css' ), array(), upmc_wellness_asset_version( 'assets/css/main.css' ) );
		$alt = upmc_wellness_alt();
		if ( $alt ) {
			wp_enqueue_style( "upmc-wellness-$alt", get_theme_file_uri( "assets/css/$alt.css" ), array( 'upmc-wellness' ), upmc_wellness_asset_version( "assets/css/$alt.css" ) );
			wp_enqueue_script_module( "upmc-wellness-$alt", get_theme_file_uri( "assets/build/$alt.js" ), array(), upmc_wellness_asset_version( "assets/build/$alt.js" ) );
		} elseif ( is_front_page() ) {
			wp_enqueue_script_module( 'upmc-wellness', get_theme_file_uri( 'assets/build/main.js' ), array(), upmc_wellness_asset_version( 'assets/build/main.js' ) );
		} else {
			wp_enqueue_script_module( 'upmc-wellness-site', get_theme_file_uri( 'assets/build/site.js' ), array(), upmc_wellness_asset_version( 'assets/build/site.js' ) );
		}
	}
);

/** Lets CSS hold the hero back for its entrance only when scripting is on. */
add_action(
	'wp_head',
	function () {
		echo "<script>document.documentElement.classList.add('js')</script>\n";
	},
	1
);

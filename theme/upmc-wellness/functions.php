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

/** The alternate homepage has its own layout, stylesheet and script. */
function upmc_wellness_is_day() {
	return is_page_template( 'homepage-alt' );
}

add_filter(
	'body_class',
	function ( $classes ) {
		if ( upmc_wellness_is_day() ) {
			$classes[] = 'is-day';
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
		add_editor_style( array( 'assets/css/main.css', 'assets/css/day.css', 'assets/css/editor.css' ) );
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
		if ( upmc_wellness_is_day() ) {
			wp_enqueue_style( 'upmc-wellness-day', get_theme_file_uri( 'assets/css/day.css' ), array( 'upmc-wellness' ), upmc_wellness_asset_version( 'assets/css/day.css' ) );
			wp_enqueue_script_module( 'upmc-wellness-day', get_theme_file_uri( 'assets/build/day.js' ), array(), upmc_wellness_asset_version( 'assets/build/day.js' ) );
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

package com.m4roon3d.repwise.health

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle

/** Health Connect's "Privacy policy" link for Repwise: opens the policy page and closes. */
class HealthRationaleActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        try {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://m4roon3d.github.io/repwise/privacy.html")))
        } catch (_: Exception) {
            // No browser: nothing to show.
        }
        finish()
    }
}

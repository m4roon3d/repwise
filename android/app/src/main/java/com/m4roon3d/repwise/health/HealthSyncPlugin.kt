package com.m4roon3d.repwise.health

import androidx.activity.result.ActivityResult
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.BodyFatRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.LeanBodyMassRecord
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.records.metadata.Metadata
import androidx.health.connect.client.units.Mass
import androidx.health.connect.client.units.Percentage
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import java.time.Instant
import java.time.ZoneId
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import org.json.JSONObject

/**
 * Writes Repwise data to Health Connect: body scans (weight, body fat %, lean mass) and workout
 * sessions. Every record carries a client id, so syncing again updates instead of duplicating.
 * JS: HealthSync.availability(), requestPermissions(), hasPermissions(), syncBody({ scans }),
 * syncWorkouts({ sessions }), openSettings().
 */
@CapacitorPlugin(name = "HealthSync")
class HealthSyncPlugin : Plugin() {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)

    private val permissions = setOf(
        HealthPermission.getWritePermission(WeightRecord::class),
        HealthPermission.getWritePermission(BodyFatRecord::class),
        HealthPermission.getWritePermission(LeanBodyMassRecord::class),
        HealthPermission.getWritePermission(ExerciseSessionRecord::class),
    )

    private val contract = PermissionController.createRequestPermissionResultContract()

    private fun client(): HealthConnectClient? =
        if (HealthConnectClient.getSdkStatus(context) == HealthConnectClient.SDK_AVAILABLE) {
            HealthConnectClient.getOrCreate(context)
        } else {
            null
        }

    @PluginMethod
    fun availability(call: PluginCall) {
        val status = when (HealthConnectClient.getSdkStatus(context)) {
            HealthConnectClient.SDK_AVAILABLE -> "available"
            HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> "needs-update"
            else -> "unavailable"
        }
        call.resolve(JSObject().put("status", status))
    }

    @PluginMethod
    fun hasPermissions(call: PluginCall) {
        val c = client() ?: return call.resolve(JSObject().put("all", false).put("any", false))
        scope.launch {
            try {
                val granted = c.permissionController.getGrantedPermissions()
                call.resolve(JSObject().put("all", granted.containsAll(permissions)).put("any", granted.any { it in permissions }))
            } catch (e: Exception) {
                call.reject(e.message ?: "Could not check Health Connect permissions")
            }
        }
    }

    @PluginMethod
    fun requestPermissions(call: PluginCall) {
        if (client() == null) return call.reject("Health Connect is not available on this phone")
        val intent = contract.createIntent(context, permissions)
        startActivityForResult(call, intent, "onPermissionResult")
    }

    @ActivityCallback
    private fun onPermissionResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        val granted = contract.parseResult(result.resultCode, result.data)
        call.resolve(JSObject().put("all", granted.containsAll(permissions)).put("any", granted.any { it in permissions }))
    }

    @PluginMethod
    fun openSettings(call: PluginCall) {
        try {
            val i = android.content.Intent(HealthConnectClient.ACTION_HEALTH_CONNECT_SETTINGS)
                .addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(i)
            call.resolve()
        } catch (e: Exception) {
            call.reject("Could not open Health Connect")
        }
    }

    private fun zone(t: Instant) = ZoneId.systemDefault().rules.getOffset(t)

    private fun meta(id: String, version: Long) = Metadata.manualEntry(clientRecordId = id, clientRecordVersion = version)

    /** scans: [{ id, at (epoch ms), weightKg?, pbf?, ffmKg? }] */
    @PluginMethod
    fun syncBody(call: PluginCall) {
        val c = client() ?: return call.reject("Health Connect is not available on this phone")
        val scans = call.getArray("scans") ?: JSArray()
        val version = System.currentTimeMillis()
        val records = mutableListOf<Record>()
        for (i in 0 until scans.length()) {
            val s: JSONObject = scans.optJSONObject(i) ?: continue
            val id = s.optString("id")
            if (id.isEmpty()) continue
            val at = Instant.ofEpochMilli(s.optLong("at"))
            val off = zone(at)
            if (s.has("weightKg")) records += WeightRecord(time = at, zoneOffset = off, weight = Mass.kilograms(s.getDouble("weightKg")), metadata = meta("repwise-$id-weight", version))
            if (s.has("pbf")) records += BodyFatRecord(time = at, zoneOffset = off, percentage = Percentage(s.getDouble("pbf")), metadata = meta("repwise-$id-bodyfat", version))
            if (s.has("ffmKg")) records += LeanBodyMassRecord(time = at, zoneOffset = off, mass = Mass.kilograms(s.getDouble("ffmKg")), metadata = meta("repwise-$id-lean", version))
        }
        insert(c, records, call)
    }

    /** sessions: [{ id, start, end (epoch ms), title, notes }] */
    @PluginMethod
    fun syncWorkouts(call: PluginCall) {
        val c = client() ?: return call.reject("Health Connect is not available on this phone")
        val sessions = call.getArray("sessions") ?: JSArray()
        val version = System.currentTimeMillis()
        val records = mutableListOf<Record>()
        for (i in 0 until sessions.length()) {
            val s: JSONObject = sessions.optJSONObject(i) ?: continue
            val id = s.optString("id")
            if (id.isEmpty()) continue
            val start = Instant.ofEpochMilli(s.optLong("start"))
            val end = Instant.ofEpochMilli(s.optLong("end"))
            if (!end.isAfter(start)) continue
            records += ExerciseSessionRecord(
                startTime = start,
                startZoneOffset = zone(start),
                endTime = end,
                endZoneOffset = zone(end),
                exerciseType = ExerciseSessionRecord.EXERCISE_TYPE_STRENGTH_TRAINING,
                title = s.optString("title").ifEmpty { null },
                notes = s.optString("notes").ifEmpty { null },
                metadata = meta("repwise-$id", version),
            )
        }
        insert(c, records, call)
    }

    private fun insert(c: HealthConnectClient, records: List<Record>, call: PluginCall) {
        if (records.isEmpty()) return call.resolve(JSObject().put("written", 0))
        scope.launch {
            try {
                // Health Connect caps a single insert; stay well under it.
                records.chunked(500).forEach { c.insertRecords(it) }
                call.resolve(JSObject().put("written", records.size))
            } catch (e: SecurityException) {
                call.reject("Health Connect permission missing", "PERMISSION")
            } catch (e: Exception) {
                call.reject(e.message ?: "Health Connect write failed")
            }
        }
    }
}

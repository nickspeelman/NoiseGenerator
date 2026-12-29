import com.android.build.api.artifact.SingleArtifact
import javax.xml.parsers.DocumentBuilderFactory

plugins { id("com.android.application") version "9.4.1" }

android {
    namespace = "com.nickspeelman.noisegenerator"
    compileSdk = 37
    defaultConfig {
        applicationId = "com.nickspeelman.noisegenerator"
        minSdk = 26
        targetSdk = 37
        versionCode = 26
        versionName = "0.1.0-alpha26"
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    sourceSets["test"].resources.srcDir("../fixtures")
    buildTypes["release"].isMinifyEnabled = false
}
dependencies {
    implementation("com.google.zxing:core:3.5.3")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20240303")
}

tasks.withType<Test>().configureEach {
    inputs.files(rootProject.file("build/interop.json")).optional()
}

abstract class OfflineManifest : DefaultTask() {
    @get:InputFile @get:PathSensitive(PathSensitivity.NONE)
    abstract val source: RegularFileProperty
    @get:OutputFile abstract val result: RegularFileProperty

    @TaskAction fun checkPermissions() {
        val input = source.get().asFile
        input.inputStream().use { verify(it) }
        input.copyTo(result.get().asFile, overwrite = true)
    }

    companion object {
        fun verify(stream: java.io.InputStream) {
            val factory = DocumentBuilderFactory.newInstance().apply { isNamespaceAware = true }
            val nodes = factory.newDocumentBuilder().parse(stream).getElementsByTagName("*")
            for (i in 0 until nodes.length) {
                val node = nodes.item(i)
                if (node.localName.startsWith("uses-permission")) {
                    val permission = node.attributes.getNamedItemNS("http://schemas.android.com/apk/res/android","name")
                    check(permission?.nodeValue != "android.permission.INTERNET") { "Internet access prohibited in release" }
                }
            }
        }
    }
}

tasks.register("testPermissionGuard") {
    doLast {
        for (tag in listOf("uses-permission","uses-permission-sdk-23","uses-permission-sdk-m")) {
            val body = """<manifest xmlns:a="http://schemas.android.com/apk/res/android"><$tag a:name="android.permission.INTERNET"/></manifest>"""
            val failure = runCatching { OfflineManifest.verify(body.byteInputStream()) }.exceptionOrNull()
            check(failure?.message == "Internet access prohibited in release")
        }
    }
}
androidComponents.onVariants(androidComponents.selector().withBuildType("release")) { variant ->
    val guard = tasks.register<OfflineManifest>("verify${variant.name.replaceFirstChar { it.uppercase() }}NoInternetPermission")
    variant.artifacts.use(guard).wiredWithFiles(OfflineManifest::source, OfflineManifest::result)
        .toTransform(SingleArtifact.MERGED_MANIFEST)
}

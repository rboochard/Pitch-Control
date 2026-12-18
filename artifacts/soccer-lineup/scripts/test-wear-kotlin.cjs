const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const androidDir = path.resolve(__dirname, "..", "android");
const javaExecutable = process.platform === "win32" ? "java.exe" : "java";

function isJavaHome(candidate) {
  if (!candidate) return false;
  const executable = path.join(candidate, "bin", javaExecutable);
  return fs.existsSync(executable);
}

function findJavaHome() {
  if (isJavaHome(process.env.JAVA_HOME)) return process.env.JAVA_HOME;
  const gradleJdks = path.join(os.homedir(), ".gradle", "jdks");
  if (fs.existsSync(gradleJdks)) {
    for (const entry of fs.readdirSync(gradleJdks)) {
      const candidate = path.join(gradleJdks, entry);
      if (isJavaHome(candidate)) return candidate;
    }
  }
  return null;
}

function runWearKotlinTests() {
  const javaHome = findJavaHome();
  if (!javaHome) {
    console.error("FAIL: no JDK 17 found in JAVA_HOME or ~/.gradle/jdks.");
    process.exitCode = 1;
    return;
  }
  const isWindows = process.platform === "win32";
  const gradleCommand = path.join(androidDir, isWindows ? "gradlew.bat" : "gradlew");
  const env = {
    ...process.env,
    JAVA_HOME: javaHome,
    PATH: `${path.join(javaHome, "bin")}${path.delimiter}${process.env.PATH ?? ""}`,
  };
  const result = spawnSync(
    gradleCommand,
    [":wear:testDebugUnitTest", ":app:testDebugUnitTest", "--console=plain"],
    { cwd: androidDir, env, stdio: "inherit", shell: isWindows },
  );
  if (result.error) throw result.error;
  if (result.status !== 0) {
    process.exitCode = result.status ?? 1;
    return;
  }
  console.log("PASS: Android wear and phone bridge unit tests pass.");
}

runWearKotlinTests();

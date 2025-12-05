
const encoder = new TextEncoder();
const decoder = new TextDecoder();

const messageInput = document.getElementById("messageInput");
const gammaType = document.getElementById("gammaType");
const generateGammaBtn = document.getElementById("generateGammaBtn");
const gammaOutput = document.getElementById("gammaOutput");
const encryptBtn = document.getElementById("encryptBtn");
const decryptBtn = document.getElementById("decryptBtn");
const cipherOutput = document.getElementById("cipherOutput");
const cipherInput = document.getElementById("cipherInput");
const gammaInput = document.getElementById("gammaInput");
const messageOutput = document.getElementById("messageOutput");
const status = document.getElementById("status");


let currentGammaBytes = null;

// ====== Утиліти ======

/**
 * Перетворює текст у байти UTF-8
 */
function textToBytes(text) {
  return encoder.encode(text);
}

/**
 * Перетворює байти у текст UTF-8
 */
function bytesToText(bytes) {
  return decoder.decode(bytes);
}

/**
 * Генерує випадкові байти заданої довжини
 */
function randomBytes(len) {
  const arr = new Uint8Array(len);
  if (window.crypto && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < len; i++) {
      arr[i] = Math.floor(Math.random() * 256);
    }
  }
  return arr;
}

/**
 * Перетворює байти у hex-рядок
 */
function bytesToHex(bytes) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Перетворює hex-рядок у байти
 * @throws {Error} якщо hex некоректний
 */
function hexToBytes(hex) {
  // Видаляємо пробіли та переводимо у нижній регістр
  hex = hex.replace(/\s+/g, "").toLowerCase();

  // Перевірка на коректність hex
  if (!/^[0-9a-f]*$/.test(hex)) {
    throw new Error("Некоректний hex-рядок: містить недопустимі символи");
  }

  if (hex.length % 2 !== 0) {
    throw new Error("Некоректний hex-рядок: непарна кількість символів");
  }

  const len = hex.length / 2;
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = parseInt(hex.substr(i * 2, 2), 16);
  }
  return out;
}

/**
 * Повторює гамму циклічно до потрібної довжини
 */
function repeatGamma(gammaBytes, targetLen) {
  if (gammaBytes.length === 0) {
    throw new Error("Гамма порожня");
  }

  if (gammaBytes.length >= targetLen) {
    return gammaBytes.subarray(0, targetLen);
  }

  const result = new Uint8Array(targetLen);
  for (let i = 0; i < targetLen; i++) {
    result[i] = gammaBytes[i % gammaBytes.length];
  }
  return result;
}

/**
 * Виконує XOR двох масивів байтів
 */
function xorBytes(messageBytes, gammaBytes) {
  if (messageBytes.length !== gammaBytes.length) {
    throw new Error("Довжини масивів не співпадають");
  }

  const result = new Uint8Array(messageBytes.length);
  for (let i = 0; i < messageBytes.length; i++) {
    result[i] = messageBytes[i] ^ gammaBytes[i];
  }
  return result;
}

// ====== Логіка ======

/**
 * Генерує гамму відповідно до типу
 */
function generateGamma(messageBytes, gammaType) {
  const messageLen = messageBytes.length;

  if (gammaType === "long") {
    // GammaLong: довжина >= довжини тексту
    const gammaLen = messageLen + Math.floor(Math.random() * 10) + 1; // мінімум messageLen + 1
    return randomBytes(gammaLen);
  } else {
    // GammaShort: довжина < довжини тексту
    if (messageLen <= 1) {
      throw new Error("Текст занадто короткий для короткої гами");
    }
    const gammaLen = Math.floor(Math.random() * (messageLen - 1)) + 1; // від 1 до messageLen - 1
    return randomBytes(gammaLen);
  }
}

/**
 * Показує повідомлення про статус
 */
function showStatus(message, isError = false) {
  status.textContent = message;
  status.className = isError ? "status error" : "status success";
  setTimeout(() => {
    status.textContent = "";
    status.className = "status";
  }, 5000);
}

/**
 * Перевіряє, чи текст українською мовою та має достатню довжину
 */
function validateUkrainianText(text) {
  if (!text || text.trim().length === 0) {
    return { valid: false, message: "Введіть відкритий текст" };
  }

  if (text.length < 10) {
    return {
      valid: false,
      message: "Текст має бути українською і ≥ 10 символів",
    };
  }

  // Проста перевірка на наявність українських символів
  const ukrainianPattern = /[а-яА-ЯіІїЇєЄґҐ]/;
  if (!ukrainianPattern.test(text)) {
    return { valid: false, message: "Текст має містити українські символи" };
  }

  return { valid: true };
}

/**
 * Шифрування
 */
function encrypt() {
  try {
    // 1. Зчитуємо відкритий текст
    const plainText = messageInput.value.trim();
    const validation = validateUkrainianText(plainText);
    if (!validation.valid) {
      showStatus(validation.message, true);
      return;
    }

    // 2. Перетворюємо у байти
    const messageBytes = textToBytes(plainText);

    // 3. Отримуємо або генеруємо гамму
    let gammaBytes = currentGammaBytes;

    // Якщо гамма не згенерована, спробуємо зчитати з gammaOutput
    if (!gammaBytes) {
      const gammaHex = gammaOutput.value.trim();
      if (gammaHex) {
        try {
          gammaBytes = hexToBytes(gammaHex);
        } catch (e) {
          showStatus(
            "Некоректна гамма в полі виводу. Згенеруйте нову гаму.",
            true
          );
          return;
        }
      } else {
        // Генеруємо автоматично
        const selectedType = gammaType.value;
        gammaBytes = generateGamma(messageBytes, selectedType);
        currentGammaBytes = gammaBytes;
        gammaOutput.value = bytesToHex(gammaBytes);
        showStatus(`Гамма автоматично згенерована (тип: ${selectedType})`);
      }
    }

    // 4. Повторюємо гамму до потрібної довжини
    const extendedGamma = repeatGamma(gammaBytes, messageBytes.length);

    // 5. Виконуємо XOR
    const cipherBytes = xorBytes(messageBytes, extendedGamma);

    // 6. Виводимо результат
    cipherOutput.value = bytesToHex(cipherBytes);

    showStatus("Шифрування виконано успішно!");
  } catch (error) {
    showStatus("Помилка при шифруванні: " + error.message, true);
    console.error(error);
  }
}

/**
 * Дешифрування
 */
function decrypt() {
  try {
    // 1. Зчитуємо шифротекст
    const cipherHex = cipherInput.value.trim();
    if (!cipherHex) {
      showStatus("Введіть шифротекст (hex)", true);
      return;
    }

    let cipherBytes;
    try {
      cipherBytes = hexToBytes(cipherHex);
    } catch (e) {
      showStatus("Некоректний hex у шифротексті: " + e.message, true);
      return;
    }

    // 2. Зчитуємо гамму
    const gammaHex = gammaInput.value.trim();
    if (!gammaHex) {
      showStatus("Введіть гамму (hex)", true);
      return;
    }

    let gammaBytes;
    try {
      gammaBytes = hexToBytes(gammaHex);
    } catch (e) {
      showStatus("Некоректний hex у гамі: " + e.message, true);
      return;
    }

    // 3. Повторюємо гамму до потрібної довжини
    const extendedGamma = repeatGamma(gammaBytes, cipherBytes.length);

    // 4. Виконуємо XOR
    const messageBytes = xorBytes(cipherBytes, extendedGamma);

    // 5. Перетворюємо байти назад у текст
    const plainText = bytesToText(messageBytes);

    // 6. Виводимо результат
    messageOutput.value = plainText;

    showStatus("Дешифрування виконано успішно!");
  } catch (error) {
    showStatus("Помилка при дешифруванні: " + error.message, true);
    console.error(error);
  }
}

/**
 * Генерація гами
 */
function generateGammaHandler() {
  try {
    // Перевіряємо, чи є текст для визначення довжини
    const plainText = messageInput.value.trim();
    if (!plainText || plainText.length < 10) {
      showStatus(
        "Спочатку введіть текст ≥ 10 символів для визначення довжини гами",
        true
      );
      return;
    }

    const messageBytes = textToBytes(plainText);
    const selectedType = gammaType.value;

    currentGammaBytes = generateGamma(messageBytes, selectedType);
    gammaOutput.value = bytesToHex(currentGammaBytes);

    const typeName = selectedType === "long" ? "GammaLong" : "GammaShort";
    showStatus(
      `Гамма згенерована (${typeName}, довжина: ${currentGammaBytes.length} байт)`
    );
  } catch (error) {
    showStatus("Помилка при генерації гами: " + error.message, true);
    console.error(error);
  }
}

// ====== Обробники подій ======

generateGammaBtn.addEventListener("click", generateGammaHandler);
encryptBtn.addEventListener("click", encrypt);
decryptBtn.addEventListener("click", decrypt);

// Дозволяємо використовувати Enter для швидкого шифрування (Ctrl+Enter)
messageInput.addEventListener("keydown", (e) => {
  if (e.ctrlKey && e.key === "Enter") {
    encrypt();
  }
});

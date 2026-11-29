// Parsing of amounts and decoding of statement files shared by the statement parsers.
package io.github.alexbosch3000.familyhub.accounting.internal;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.Charset;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import org.jspecify.annotations.Nullable;

final class Amounts {

    static final Charset WINDOWS_1252 = Charset.forName("windows-1252");

    private Amounts() {
    }

    /**
     * Signed cents of an amount written the French or the English way: "-1 234,56", "1.234,56 €",
     * "-45.20", "+12". Null when the text is not an amount.
     */
    static @Nullable Long cents(String text) {
        String value = text.replaceAll("[\\s\\u00A0\\u202F€]|EUR", "");
        if (value.isEmpty()) {
            return null;
        }
        int comma = value.lastIndexOf(',');
        int dot = value.lastIndexOf('.');
        if (comma >= 0 && dot >= 0) {
            value = comma > dot ? value.replace(".", "").replace(',', '.') : value.replace(",", "");
        } else if (comma >= 0) {
            value = value.replace(',', '.');
        }
        if (!value.matches("[+-]?\\d+(\\.\\d{1,2})?")) {
            return null;
        }
        return new BigDecimal(value).movePointRight(2).setScale(0, RoundingMode.HALF_UP).longValueExact();
    }

    /** UTF-8 when the bytes are valid UTF-8 (a byte order mark is dropped), else Windows-1252 as French banks use. */
    static String decode(byte[] bytes) {
        try {
            String text = StandardCharsets.UTF_8.newDecoder().onMalformedInput(CodingErrorAction.REPORT)
                    .onUnmappableCharacter(CodingErrorAction.REPORT).decode(ByteBuffer.wrap(bytes)).toString();
            return text.startsWith("﻿") ? text.substring(1) : text;
        } catch (CharacterCodingException e) {
            return new String(bytes, WINDOWS_1252);
        }
    }
}

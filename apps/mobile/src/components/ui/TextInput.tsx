import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput as RNTextInput,
  TextInputProps as RNTextInputProps,
  View,
  ViewStyle,
} from 'react-native';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';

interface TextInputProps extends RNTextInputProps {
  label?: string;
  helperText?: string;
  errorMessage?: string;
  leadingIcon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
  containerStyle?: ViewStyle;
}

export const TextInput: React.FC<TextInputProps> = ({
  label,
  helperText,
  errorMessage,
  leadingIcon,
  trailingIcon,
  containerStyle,
  style,
  onFocus,
  onBlur,
  ...rest
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const hasError = Boolean(errorMessage);

  return (
    <View style={[styles.container, containerStyle]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}

      <View
        style={[
          styles.inputContainer,
          isFocused && styles.inputFocused,
          hasError && styles.inputError,
        ]}>
        {leadingIcon ? <View style={styles.leading}>{leadingIcon}</View> : null}

        <RNTextInput
          // The visible label is a separate Text, so name the field for screen readers too.
          accessibilityLabel={label}
          style={[styles.input, style]}
          placeholderTextColor={Palette.slate400}
          onFocus={(e) => {
            setIsFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            onBlur?.(e);
          }}
          {...rest}
        />

        {trailingIcon ? <View style={styles.trailing}>{trailingIcon}</View> : null}
      </View>

      {hasError ? (
        <Text style={styles.errorText}>{errorMessage}</Text>
      ) : helperText ? (
        <Text style={styles.helperText}>{helperText}</Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.md,
  },
  label: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.slate700,
    marginBottom: Spacing.xs,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.white,
    borderWidth: 1.5,
    borderColor: Palette.slate300,
    borderRadius: BorderRadius.md,
    minHeight: TouchTarget.minHeight,
    paddingHorizontal: Spacing.md,
  },
  inputFocused: {
    borderColor: Palette.navy800,
  },
  inputError: {
    borderColor: Palette.dangerText,
  },
  input: {
    flex: 1,
    fontSize: Typography.fontSizes.base,
    color: Palette.slate900,
    paddingVertical: Spacing.sm,
  },
  leading: {
    marginRight: Spacing.sm,
  },
  trailing: {
    marginLeft: Spacing.sm,
  },
  errorText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.dangerText,
    marginTop: Spacing.xs,
  },
  helperText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
    marginTop: Spacing.xs,
  },
});

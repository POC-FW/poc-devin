package com.example.bean;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import java.util.List;

import org.junit.Before;
import org.junit.Test;

public class GreetingBeanTest {

    private GreetingBean greetingBean;

    @Before
    public void setUp() {
        greetingBean = new GreetingBean();
    }

    @Test
    public void getMessageReturnsNullBeforeGreet() {
        // Arrange
        GreetingBean bean = new GreetingBean();

        // Act
        String message = bean.getMessage();

        // Assert
        assertNull(message);
    }

    @Test
    public void getNameReturnsNullBeforeSet() {
        // Arrange
        GreetingBean bean = new GreetingBean();

        // Act
        String name = bean.getName();

        // Assert
        assertNull(name);
    }

    @Test
    public void setNameStoresValueAndGetNameReturnsIt() {
        // Arrange
        GreetingBean bean = new GreetingBean();
        String expectedName = "Devin";

        // Act
        bean.setName(expectedName);

        // Assert
        assertEquals(expectedName, bean.getName());
    }

    @Test
    public void setNameAcceptsNull() {
        // Arrange
        GreetingBean bean = new GreetingBean();
        bean.setName("Devin");

        // Act
        bean.setName(null);

        // Assert
        assertNull(bean.getName());
    }

    @Test
    public void greetWithNullNameGreetsWorld() {
        // Arrange
        GreetingBean bean = new GreetingBean();
        bean.setName(null);

        // Act
        bean.greet();

        // Assert
        String message = bean.getMessage();
        assertNotNull(message);
        assertTrue(message.startsWith("Hello, World! ("));
        assertTrue(message.endsWith(")"));
    }

    @Test
    public void greetWithBlankNameGreetsWorld() {
        // Arrange
        GreetingBean bean = new GreetingBean();
        bean.setName("   ");

        // Act
        bean.greet();

        // Assert
        assertTrue(bean.getMessage().startsWith("Hello, World! ("));
    }

    @Test
    public void greetWithEmptyNameGreetsWorld() {
        // Arrange
        GreetingBean bean = new GreetingBean();
        bean.setName("");

        // Act
        bean.greet();

        // Assert
        assertTrue(bean.getMessage().startsWith("Hello, World! ("));
    }

    @Test
    public void greetWithNameTrimsWhitespace() {
        // Arrange
        GreetingBean bean = new GreetingBean();
        bean.setName("  Alice  ");

        // Act
        bean.greet();

        // Assert
        String message = bean.getMessage();
        assertNotNull(message);
        assertTrue(message.startsWith("Hello, Alice! ("));
        assertTrue(!message.contains("  Alice  "));
    }

    @Test
    public void greetWithNameIncludesTimestampInIsoFormat() {
        // Arrange
        GreetingBean bean = new GreetingBean();
        bean.setName("Bob");

        // Act
        bean.greet();

        // Assert
        String message = bean.getMessage();
        assertNotNull(message);
        String timestampPart = message.substring(message.indexOf('(') + 1, message.length() - 1);
        // ISO_LOCAL_DATE_TIME format: yyyy-MM-ddTHH:mm:ss[.nnn]
        assertTrue(timestampPart.matches("\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(\\.\\d+)?"));
    }

    @Test
    public void greetOverwritesPreviousMessage() {
        // Arrange
        GreetingBean bean = new GreetingBean();
        bean.setName("First");
        bean.greet();
        String firstMessage = bean.getMessage();
        bean.setName("Second");

        // Act
        bean.greet();

        // Assert
        assertNotNull(firstMessage);
        assertTrue(bean.getMessage().startsWith("Hello, Second! ("));
    }

    @Test
    public void getTechnologiesReturnsFixedList() {
        // Arrange
        GreetingBean bean = new GreetingBean();

        // Act
        List<String> technologies = bean.getTechnologies();

        // Assert
        assertNotNull(technologies);
        assertEquals(3, technologies.size());
        assertEquals("Java 8", technologies.get(0));
        assertEquals("JSF 2.2", technologies.get(1));
        assertEquals("Facelets", technologies.get(2));
    }

    @Test
    public void getTechnologiesReturnsSameListAcrossCalls() {
        // Arrange
        GreetingBean bean = new GreetingBean();

        // Act
        List<String> first = bean.getTechnologies();
        List<String> second = bean.getTechnologies();

        // Assert
        assertTrue(first == second);
    }
}

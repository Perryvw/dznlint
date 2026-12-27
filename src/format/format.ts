import { DEFAULT_DZNLINT_FORMAT_CONFIG } from "../config/default-config";
import { DznLintFormatConfiguration, DznLintFormatUserConfiguration } from "../config/dznlint-configuration";
import { InputSource } from "../semantics/program";
import { Formatter } from "./formatter";
import * as Grammar from "../grammar/tree-sitter-types-formatter";
import { WhitespaceSensitiveCursor } from "./whitespace-sensitive-cursor";
import { initParser } from "../parse";

export async function format(source: InputSource, config?: DznLintFormatUserConfiguration): Promise<string> {
    const fullConfig: DznLintFormatConfiguration = {
        indent: config?.indent ?? DEFAULT_DZNLINT_FORMAT_CONFIG.indent,
        braces: config?.braces ?? DEFAULT_DZNLINT_FORMAT_CONFIG.braces,
        indent_components_interfaces:
            config?.indent_components_interfaces ?? DEFAULT_DZNLINT_FORMAT_CONFIG.indent_components_interfaces,
        target_width: config?.target_width ?? DEFAULT_DZNLINT_FORMAT_CONFIG.target_width,
    };
    const formatter = new Formatter(fullConfig);
    const parser = await initParser();
    const tree = parser.parse(source.fileContent).rootNode as Grammar.BaseNode as Grammar.root_Node;
    formatRoot(new WhitespaceSensitiveCursor(tree) as Grammar.CursorPosition<Grammar.root_Node>, formatter);
    const formatted = formatter.toString();
    return formatted.endsWith("\n") ? formatted : formatted + "\n";
}

// Sanity check to help verify we handled all possible cases in the if statement
function assertNever(x: never): void {
    console.log("never", x);
}

// Statements

function formatRoot(cursor: Grammar.CursorPosition<Grammar.root_Node>, formatter: Formatter) {
    if (cursor.gotoFirstChild()) {
        do {
            switch (cursor.nodeType) {
                case "import":
                    formatter.requirePrecedingNewLine();
                    formatImport(cursor.pos(), formatter);
                    break;
                case "interface":
                    formatter.requirePrecedingNewLine();
                    formatInterface(cursor.pos(), formatter);
                    break;
                case "component":
                    formatter.requirePrecedingNewLine();
                    formatComponent(cursor.pos(), formatter);
                    break;
                case "extern":
                    formatExtern(cursor.pos(), formatter);
                    break;
                case "dollars":
                    formatter.requirePrecedingNewLine();
                    formatDollars(cursor.pos(), formatter);
                    break;
                case "enum":
                    formatter.requirePrecedingNewLine();
                    formatEnum(cursor.pos(), formatter);
                    break;
                case "function":
                    formatFunction(cursor.pos(), formatter);
                    break;
                case "foreign_function":
                    formatForeignFunctionDeclaration(cursor.pos(), formatter);
                    break;
                case "int":
                    formatter.requirePrecedingNewLine();
                    formatInt(cursor.pos(), formatter);
                    break;
                case "namespace":
                    formatter.requirePrecedingNewLine();
                    formatNamespace(cursor, formatter);
                    break;
                case "contract":
                    formatter.requirePrecedingNewLine();
                    Assure.formatContract(cursor.pos(), formatter);
                    break;
                // generics
                case "comment":
                    formatComment(cursor.currentNode, formatter);
                    break;
                case "ERROR":
                    formatter.verbatim(cursor.nodeText);
                    break;
                case "whiteline":
                    formatter.whiteline();
                    break;
                default:
                    assertNever(cursor);
                    throw `cannot format root child ${cursor}`;
            }
        } while (cursor.gotoNextSibling());
    }
}

function formatComment(node: Grammar.comment_Node, formatter: Formatter) {
    if (!node.trailing) {
        formatter.requirePrecedingNewLine();
    } else {
        for (let i = 0; i < node.trailingSpaces; ++i) {
            // Preserve spaces before comment
            formatter.space();
        }
    }
    const isSingleLine = node.text.startsWith("//");
    if (isSingleLine) {
        formatter.singleLineComment(node.text);
    } else if (node.leading) {
        formatter.leadingComment(node.text);
    } else {
        formatter.multiLineComment(node.text);
    }
}

function formatNamespace(cursor: Grammar.CursorPosition<Grammar.namespace_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "namespace":
                if (cursor.currentNode.isNamed) {
                    formatNamespace(cursor, formatter);
                } else {
                    formatter.keyword("namespace");
                }
                break;
            case "compound_name":
                formatCompoundName(cursor.currentNode, formatter);
                break;
            case "{":
                formatter.openNamespaceBrace();
                break;
            case "}":
                formatter.closeNamespaceBrace();
                break;
            case "interface":
                formatInterface(cursor.pos(), formatter);
                break;
            case "component":
                formatComponent(cursor.pos(), formatter);
                break;
            case "contract":
                Assure.formatContract(cursor.pos(), formatter);
                break;
            case "enum":
                formatEnum(cursor.pos(), formatter);
                break;
            case "extern":
                formatExtern(cursor.pos(), formatter);
                break;
            case "function":
                formatFunction(cursor.pos(), formatter);
                break;
            case "foreign_function":
                formatForeignFunctionDeclaration(cursor.pos(), formatter);
                break;
            case "int":
                formatInt(cursor.pos(), formatter);
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format namespace member ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatInterface(cursor: Grammar.CursorPosition<Grammar.interface_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "interface":
                formatter.startInterface();
                break;
            case "scoped_name":
                formatter.name(cursor.nodeText);
                break;
            case "interface_body":
                formatInterfaceBody(cursor.pos(), formatter);
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format interface member ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatInterfaceBody(cursor: Grammar.CursorPosition<Grammar.interface_body_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "{":
                formatter.openScopedBlock();
                break;
            case "enum":
                formatEnum(cursor.pos(), formatter);
                break;
            case "}":
                formatter.endInterface();
                break;
            case "behavior":
                formatBehavior(cursor.pos(), formatter);
                break;
            case "event":
                formatEvent(cursor.pos(), formatter);
                break;
            case "int":
                formatInt(cursor.pos(), formatter);
                break;
            case "extern":
                formatExtern(cursor.pos(), formatter);
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format interface body child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatEvent(cursor: Grammar.CursorPosition<Grammar.event_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "direction":
                formatter.startEvent(cursor.nodeText);
                break;
            case "type_name":
                formatCompoundName(cursor.currentNode, formatter);
                break;
            case "event_name":
                formatter.name(cursor.nodeText);
                break;
            case "formals":
                formatFormals(cursor.pos(), formatter);
                break;
            case ";":
                formatter.endEvent();
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format event child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatEnum(cursor: Grammar.CursorPosition<Grammar.enum_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "enum":
                formatter.startEnum();
                break;
            case "scoped_name":
                formatter.name(cursor.nodeText);
                break;
            case ";":
                formatter.endEnum();
                break;
            case "fields": {
                cursor.gotoFirstChild();
                const c2 = cursor.pos();
                do {
                    switch (c2.nodeType) {
                        case "{":
                            formatter.openScopedBlock();
                            break;
                        case "member_name":
                            formatter.requirePrecedingNewLine();
                            formatter.enumMember(c2.nodeText);
                            break;
                        case ",":
                            formatter.nextEnumMember();
                            break;
                        case "}":
                            formatter.closeScopedBlock();
                            break;
                        // generics
                        case "comment":
                            formatComment(c2.currentNode, formatter);
                            break;
                        case "ERROR":
                            formatter.verbatim(cursor.nodeText);
                            break;
                        case "whiteline":
                            formatter.whiteline();
                            break;
                        default:
                            assertNever(c2);
                            throw `cannot format enum field ${cursor.nodeType}`;
                    }
                } while (cursor.gotoNextSibling());

                // back up to parent
                cursor.gotoParent();
                break;
            }
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format enum member ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatComponent(cursor: Grammar.CursorPosition<Grammar.component_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "component":
                formatter.startComponent();
                break;
            case "{":
                formatter.openScopedBlock();
                break;
            case "}":
                formatter.endComponent();
                break;
            case "port":
                formatPort(cursor.pos(), formatter);
                break;
            case "scoped_name":
                formatter.name(cursor.nodeText);
                break;
            case "behavior":
                formatBehavior(cursor.pos(), formatter);
                break;
            case "system":
                formatSystem(cursor.pos(), formatter);
                break;
            case "implements_clause":
                Assure.formatImplementsClause(cursor.pos(), formatter);
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format component child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatPort(cursor: Grammar.CursorPosition<Grammar.port_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "port_direction":
                formatter.startPort(cursor.nodeText);
                break;
            case "port_qualifiers":
                formatter.keyword(cursor.nodeText);
                break;
            case "compound_name":
                formatter.type(cursor.nodeText);
                break;
            case "name":
                formatter.name(cursor.nodeText);
                break;
            case "formals":
                formatFormals(cursor.pos(), formatter);
                break;
            case ";":
                formatter.semicolon();
                formatter.endPort();
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format interface body child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatSystem(cursor: Grammar.CursorPosition<Grammar.system_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "system":
                formatter.startSystem();
                break;
            case "system_body": {
                const c2 = cursor.pos();
                cursor.gotoFirstChild();
                do {
                    switch (c2.nodeType) {
                        case "{":
                            formatter.openScopedBlock();
                            break;
                        case "}":
                            formatter.endSystem();
                            break;
                        case "binding":
                            formatBinding(c2.pos(), formatter);
                            break;
                        case "instance":
                            formatInstance(c2.pos(), formatter);
                            break;
                        // generics
                        case "comment":
                            formatComment(c2.currentNode, formatter);
                            break;
                        case "ERROR":
                            formatter.verbatim(cursor.nodeText);
                            break;
                        case "whiteline":
                            formatter.whiteline();
                            break;
                        default:
                            assertNever(c2);
                            throw `cannot format component child ${cursor.nodeType}`;
                    }
                } while (cursor.gotoNextSibling());

                cursor.gotoParent();
                break;
            }
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format system child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatBinding(cursor: Grammar.CursorPosition<Grammar.binding_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();

    formatter.startBinding();

    do {
        switch (cursor.nodeType) {
            case "end_point":
                formatCompoundName(cursor.currentNode, formatter);
                break;
            case "<=>":
                formatter.binaryOperator(cursor.nodeText);
                break;
            case ";":
                formatter.endBinding();
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format binding child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatInstance(cursor: Grammar.CursorPosition<Grammar.instance_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();

    formatter.startInstance();

    do {
        switch (cursor.nodeType) {
            case "compound_name":
                formatter.type(cursor.nodeText);
                break;
            case "name":
                formatter.name(cursor.nodeText);
                break;
            case ";":
                formatter.endInstance();
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format instance child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatBehavior(cursor: Grammar.CursorPosition<Grammar.behavior_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "behavior":
            case "behaviour":
                formatter.startBehavior();
                break;
            case "name":
                formatter.name(cursor.nodeText);
                break;
            case "behavior_body": {
                cursor.gotoFirstChild();
                const c2 = cursor.pos();
                do {
                    switch (c2.nodeType) {
                        case "{":
                            formatter.openScopedBlock();
                            break;
                        case "}":
                            formatter.endBehavior();
                            break;
                        case "function":
                            formatter.requirePrecedingNewLine();
                            formatFunction(c2.pos(), formatter);
                            break;
                        case "enum":
                            formatter.requirePrecedingNewLine();
                            formatEnum(c2.pos(), formatter);
                            break;
                        case "variable":
                            formatter.requirePrecedingNewLine();
                            formatVariable(c2.pos(), formatter);
                            break;
                        case "guard":
                            formatter.requirePrecedingNewLine();
                            formatGuard(c2, formatter);
                            break;
                        case "int":
                            formatter.requirePrecedingNewLine();
                            formatInt(c2.pos(), formatter);
                            break;
                        case "compound":
                            formatter.requirePrecedingNewLine();
                            formatCompound(c2, formatter);
                            break;
                        case "extern":
                            formatExtern(c2.pos(), formatter);
                            break;
                        case "on":
                            formatter.requirePrecedingNewLine();
                            formatOn(c2, formatter);
                            break;
                        case "blocking":
                            formatter.requirePrecedingNewLine();
                            formatBlocking(c2, formatter);
                            break;
                        case "invariant":
                            formatInvariant(c2.pos(), formatter);
                            break;
                        // generics
                        case "comment":
                            formatComment(c2.currentNode, formatter);
                            break;
                        case "ERROR":
                            formatter.verbatim(cursor.nodeText);
                            break;
                        case "whiteline":
                            formatter.whiteline();
                            break;
                        default:
                            assertNever(c2);
                            throw `cannot format behavior body child ${cursor.nodeType}`;
                    }
                } while (cursor.gotoNextSibling());

                // back up to parent
                cursor.gotoParent();
                break;
            }
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format behavior child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatGuard(cursor: Grammar.CursorPosition<Grammar.guard_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "guard_condition":
                formatGuardCondition(cursor.pos(), formatter);
                break;
            case "compound":
                formatCompound(cursor, formatter);
                break;
            case "call_statement":
                formatCallStatement(cursor.pos(), formatter);
                break;
            case "assign":
                formatAssign(cursor.pos(), formatter);
                break;
            case "blocking":
                formatBlocking(cursor, formatter);
                break;
            case "defer":
                formatDefer(cursor, formatter);
                break;
            case "guard":
                formatGuard(cursor, formatter);
                break;
            case "if_statement":
                formatIfStatement(cursor, formatter);
                break;
            case "illegal":
                formatIllegal(cursor.pos(), formatter);
                break;
            case "interface_action_statement":
                formatInterfaceActionStatement(cursor.pos(), formatter);
                break;
            case "skip_statement":
                formatter.semicolon();
                break;
            case "on":
                formatOn(cursor, formatter);
                break;
            case "reply":
                formatReply(cursor.pos(), formatter);
                break;
            case "invariant":
                formatInvariant(cursor.pos(), formatter);
                break;
            case "variable":
                formatVariable(cursor.pos(), formatter);
                break;
            case "return":
                formatReturn(cursor.pos(), formatter);
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format guard child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatGuardCondition(cursor: Grammar.CursorPosition<Grammar.guard_condition_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "[":
                formatter.startGuard();
                break;
            case "]":
                formatter.endGuard();
                break;
            case "compound_name":
                formatCompoundName(cursor.currentNode, formatter);
                break;
            case "binary_expression":
                formatBinaryExpression(cursor, formatter);
                break;
            case "call":
                formatCall(cursor.pos(), formatter);
                break;
            case "dollars":
                formatDollars(cursor.pos(), formatter);
                break;
            case "group":
                formatGroup(cursor, formatter);
                break;
            case "literal":
                formatter.literal(cursor.nodeText);
                break;
            case "otherwise":
                formatter.keyword("otherwise");
                break;
            case "unary_expression":
                formatUnaryExpression(cursor, formatter);
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format guard child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatVariable(cursor: Grammar.CursorPosition<Grammar.variable_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();

    formatter.startVariable();

    do {
        switch (cursor.nodeType) {
            case "type_name":
                formatCompoundName(cursor.currentNode, formatter);
                break;
            case "var_name":
                formatCompoundName(cursor.currentNode, formatter);
                break;
            case "=":
                formatter.binaryOperator("=");
                break;
            case "unary_expression":
                formatUnaryExpression(cursor, formatter);
                break;
            case "compound_name":
                formatCompoundName(cursor.currentNode, formatter);
                break;
            case "call":
                formatCall(cursor.pos(), formatter);
                break;
            case "binary_expression":
                formatBinaryExpression(cursor, formatter);
                break;
            case "dollars":
                formatDollars(cursor.pos(), formatter);
                break;
            case "group":
                formatGroup(cursor, formatter);
                break;
            case "literal":
                formatter.literal(cursor.nodeText);
                break;
            case ";":
                formatter.endVariable();
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format variable child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatFunction(cursor: Grammar.CursorPosition<Grammar.function_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "type_name":
                formatter.startFunction(cursor.nodeText);
                break;
            case "name":
                formatter.name(cursor.nodeText);
                break;
            case "formals":
                formatFormals(cursor.pos(), formatter);
                break;
            case "compound":
                formatCompound(cursor, formatter);
                formatter.endFunction();
                break;
            case "function_body_one_line":
                formatOneLineFunction(cursor.pos(), formatter);
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format function child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatForeignFunctionDeclaration(
    cursor: Grammar.CursorPosition<Grammar.foreign_function_Node>,
    formatter: Formatter
) {
    formatter.requirePrecedingNewLine();
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "type_name":
                formatter.type(cursor.nodeText);
                break;
            case "name":
                formatter.name(cursor.nodeText);
                break;
            case "formals":
                formatFormals(cursor.pos(), formatter);
                break;
            case ";":
                formatter.semicolon();
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format function child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatOneLineFunction(
    cursor: Grammar.CursorPosition<Grammar.function_body_one_line_Node>,
    formatter: Formatter
) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "=":
                formatter.binaryOperator("=");
                break;
            case "binary_expression":
                formatBinaryExpression(cursor, formatter);
                break;
            case "call":
                formatCall(cursor.pos(), formatter);
                break;
            case "compound_name":
                formatCompoundName(cursor.currentNode, formatter);
                break;
            case "dollars":
                formatDollars(cursor.pos(), formatter);
                break;
            case "group":
                formatGroup(cursor, formatter);
                break;
            case "literal":
                formatter.literal(cursor.nodeText);
                break;
            case "unary_expression":
                formatUnaryExpression(cursor, formatter);
                break;
            case ";":
                formatter.semicolon();
                formatter.endFunction();
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format function child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatFormals(cursor: Grammar.CursorPosition<Grammar.formals_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "(":
                formatter.startFormals();
                break;
            case ")":
                formatter.endFormals();
                break;
            case ",":
                formatter.nextFormal();
                break;
            case "formal":
                formatFormal(cursor.pos(), formatter);
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format formals child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatFormal(cursor: Grammar.CursorPosition<Grammar.formal_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "formal_direction":
                formatter.keyword(cursor.nodeText);
                break;
            case "type_name":
                formatter.name(cursor.nodeText);
                break;
            case "var_name":
                formatter.name(cursor.nodeText);
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format formal child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatCompound(cursor: Grammar.CursorPosition<Grammar.compound_Node>, formatter: Formatter) {
    if (cursor.currentNode.childCount === 2) {
        formatter.requirePrecedingSpace();
        formatter.openBrace();
        formatter.closeBrace();
        return;
    }

    const containsGuards = compoundContainsGuards(cursor);

    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "{":
                formatter.openCompound(containsGuards);
                break;
            case "}":
                formatter.closeCompound();
                break;
            case "assign":
                formatter.requirePrecedingNewLine();
                formatAssign(cursor.pos(), formatter);
                break;
            case "call_statement":
                formatter.requirePrecedingNewLine();
                formatCallStatement(cursor.pos(), formatter);
                break;
            case "blocking":
                formatter.requirePrecedingNewLine();
                formatBlocking(cursor, formatter);
                break;
            case "defer":
                formatter.requirePrecedingNewLine();
                formatDefer(cursor, formatter);
                break;
            case "guard":
                formatter.requirePrecedingNewLine();
                formatGuard(cursor, formatter);
                break;
            case "if_statement":
                formatter.requirePrecedingNewLine();
                formatIfStatement(cursor, formatter);
                break;
            case "illegal":
                formatter.requirePrecedingNewLine();
                formatIllegal(cursor.pos(), formatter);
                break;
            case "interface_action_statement":
                formatter.requirePrecedingNewLine();
                formatInterfaceActionStatement(cursor.pos(), formatter);
                break;
            case "skip_statement":
                formatter.semicolon();
                break;
            case "on":
                formatter.requirePrecedingNewLine();
                formatOn(cursor, formatter);
                break;
            case "reply":
                formatter.requirePrecedingNewLine();
                formatReply(cursor.pos(), formatter);
                break;
            case "invariant":
                formatter.requirePrecedingNewLine();
                formatInvariant(cursor.pos(), formatter);
                break;
            case "compound":
                formatCompound(cursor, formatter);
                break;
            case "variable":
                formatter.requirePrecedingNewLine();
                formatVariable(cursor.pos(), formatter);
                break;
            case "return":
                formatter.requirePrecedingNewLine();
                formatReturn(cursor.pos(), formatter);
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format compound child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatReturn(cursor: Grammar.CursorPosition<Grammar.return_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "return":
                formatter.return();
                break;
            case ";":
                formatter.semicolon();
                break;
            case "binary_expression":
                formatBinaryExpression(cursor, formatter);
                break;
            case "call":
                formatCall(cursor.pos(), formatter);
                break;
            case "compound_name":
                formatCompoundName(cursor.currentNode, formatter);
                break;
            case "dollars":
                formatDollars(cursor.pos(), formatter);
                break;
            case "group":
                formatGroup(cursor, formatter);
                break;
            case "literal":
                formatter.literal(cursor.nodeText);
                break;
            case "unary_expression":
                formatUnaryExpression(cursor, formatter);
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format return child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatOn(cursor: Grammar.CursorPosition<Grammar.on_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "on":
                formatter.startOn();
                break;
            case "triggers":
                formatTriggers(cursor.pos(), formatter);
                break;
            case ":":
                formatter.colon();
                break;
            case "compound":
                formatCompound(cursor, formatter);
                break;
            case "call_statement":
                formatCallStatement(cursor.pos(), formatter);
                break;
            case "assign":
                formatAssign(cursor.pos(), formatter);
                break;
            case "blocking":
                formatBlocking(cursor, formatter);
                break;
            case "defer":
                formatDefer(cursor, formatter);
                break;
            case "guard":
                formatGuard(cursor, formatter);
                break;
            case "if_statement":
                formatIfStatement(cursor, formatter);
                break;
            case "illegal":
                formatIllegal(cursor.pos(), formatter);
                break;
            case "interface_action_statement":
                formatInterfaceActionStatement(cursor.pos(), formatter);
                break;
            case "invariant":
                formatInvariant(cursor.pos(), formatter);
                break;
            case "reply":
                formatReply(cursor.pos(), formatter);
                break;
            case "return":
                formatReturn(cursor.pos(), formatter);
                break;
            case "skip_statement":
                formatter.semicolon();
                break;
            case "variable":
                formatVariable(cursor.pos(), formatter);
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format on child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    formatter.endOn();
    cursor.gotoParent();
}

function formatBlocking(cursor: Grammar.CursorPosition<Grammar.blocking_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "blocking":
                formatter.keyword("blocking");
                break;
            case "on":
                formatOn(cursor, formatter);
                break;
            case "call_statement":
                formatCallStatement(cursor.pos(), formatter);
                break;
            case "assign":
                formatAssign(cursor.pos(), formatter);
                break;
            case "compound":
                formatCompound(cursor, formatter);
                break;
            case "defer":
                formatDefer(cursor, formatter);
                break;
            case "guard":
                formatGuard(cursor, formatter);
                break;
            case "if_statement":
                formatIfStatement(cursor, formatter);
                break;
            case "illegal":
                formatIllegal(cursor.pos(), formatter);
                break;
            case "interface_action_statement":
                formatInterfaceActionStatement(cursor.pos(), formatter);
                break;
            case "invariant":
                formatInvariant(cursor.pos(), formatter);
                break;
            case "reply":
                formatReply(cursor.pos(), formatter);
                break;
            case "return":
                formatReturn(cursor.pos(), formatter);
                break;
            case "skip_statement":
                formatter.semicolon();
                break;
            case "variable":
                formatVariable(cursor.pos(), formatter);
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format blocking child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatTriggers(cursor: Grammar.CursorPosition<Grammar.triggers_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    formatter.startTriggers();
    do {
        switch (cursor.nodeType) {
            case "trigger": {
                cursor.gotoFirstChild();
                formatter.startTrigger();
                const c2 = cursor.pos();
                do {
                    switch (c2.nodeType) {
                        case "optional":
                            formatter.keyword("optional");
                            break;
                        case "inevitable":
                            formatter.keyword("inevitable");
                            break;
                        case "compound_name":
                            formatCompoundName(c2.currentNode, formatter);
                            break;
                        case "trigger_formals":
                            formatTriggerFormals(c2.pos(), formatter);
                            break;
                        // generics
                        case "comment":
                            formatComment(c2.currentNode, formatter);
                            break;
                        case "ERROR":
                            formatter.verbatim(cursor.nodeText);
                            break;
                        case "whiteline":
                            formatter.whiteline();
                            break;
                        default:
                            assertNever(c2);
                            throw `cannot format trigger child ${cursor.nodeType}`;
                    }
                } while (cursor.gotoNextSibling());

                cursor.gotoParent();
                break;
            }
            case ",":
                formatter.nextTrigger();
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format triggers child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    formatter.endTriggers();
    cursor.gotoParent();
}

function formatTriggerFormals(cursor: Grammar.CursorPosition<Grammar.trigger_formals_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "(":
                formatter.openParen();
                break;
            case ",":
                formatter.nextFormal();
                break;
            case ")":
                formatter.closeParen();
                break;
            case "trigger_formal": {
                cursor.gotoFirstChild();
                const c2 = cursor.pos();
                do {
                    switch (c2.nodeType) {
                        case "name":
                            formatCompoundName(c2.currentNode, formatter);
                            break;
                        case "<-":
                            formatter.binaryOperator("<-");
                            break;
                        // generics
                        case "comment":
                            formatComment(c2.currentNode, formatter);
                            break;
                        case "ERROR":
                            formatter.verbatim(cursor.nodeText);
                            break;
                        case "whiteline":
                            formatter.whiteline();
                            break;
                        default:
                            assertNever(c2);
                            throw `cannot format trigger formal child ${cursor.nodeType}`;
                    }
                } while (cursor.gotoNextSibling());

                cursor.gotoParent();
                break;
            }
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format trigger formals child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatAssign(cursor: Grammar.CursorPosition<Grammar.assign_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "name":
                formatCompoundName(cursor.currentNode, formatter);
                break;
            case "compound_name":
                formatCompoundName(cursor.currentNode, formatter);
                break;
            case "=":
                formatter.binaryOperator("=");
                break;
            case ";":
                formatter.endVariable();
                break;
            case "binary_expression":
                formatBinaryExpression(cursor, formatter);
                break;
            case "call":
                formatCall(cursor.pos(), formatter);
                break;
            case "dollars":
                formatDollars(cursor.pos(), formatter);
                break;
            case "group":
                formatGroup(cursor, formatter);
                break;
            case "literal":
                formatter.literal(cursor.nodeText);
                break;
            case "unary_expression":
                formatUnaryExpression(cursor, formatter);
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format assign child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatDefer(cursor: Grammar.CursorPosition<Grammar.defer_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "defer":
                formatter.keyword("defer");
                break;
            case "call_statement":
                formatCallStatement(cursor.pos(), formatter);
                break;
            case "arguments":
                formatArguments(cursor.pos(), formatter);
                break;
            case "variable":
                formatVariable(cursor.pos(), formatter);
                break;
            case "assign":
                formatAssign(cursor.pos(), formatter);
                break;
            case "compound":
                formatCompound(cursor, formatter);
                break;
            case "if_statement":
                formatIfStatement(cursor, formatter);
                break;
            case "illegal":
                formatIllegal(cursor.pos(), formatter);
                break;
            case "interface_action_statement":
                formatInterfaceActionStatement(cursor.pos(), formatter);
                break;
            case "reply":
                formatReply(cursor.pos(), formatter);
                break;
            case "return":
                formatReturn(cursor.pos(), formatter);
                break;
            case "skip_statement":
                formatter.semicolon();
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format defer child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatIfStatement(cursor: Grammar.CursorPosition<Grammar.if_statement_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "if":
                formatter.keyword("if");
                break;
            case "(":
                formatter.space();
                formatter.openParen();
                break;
            case ")":
                formatter.closeParen();
                break;
            case "else":
                formatter.else();
                break;
            case "call_statement":
                formatCallStatement(cursor.pos(), formatter);
                break;
            case "assign":
                formatAssign(cursor.pos(), formatter);
                break;
            case "binary_expression":
                formatBinaryExpression(cursor, formatter);
                break;
            case "call":
                formatCall(cursor.pos(), formatter);
                break;
            case "compound":
                formatCompound(cursor, formatter);
                break;
            case "compound_name":
                formatCompoundName(cursor.currentNode, formatter);
                break;
            case "defer":
                formatDefer(cursor, formatter);
                break;
            case "dollars":
                formatDollars(cursor.pos(), formatter);
                break;
            case "group":
                formatGroup(cursor, formatter);
                break;
            case "if_statement":
                formatIfStatement(cursor, formatter);
                break;
            case "illegal":
                formatIllegal(cursor.pos(), formatter);
                break;
            case "interface_action_statement":
                formatInterfaceActionStatement(cursor.pos(), formatter);
                break;
            case "literal":
                formatter.literal(cursor.nodeText);
                break;
            case "reply":
                formatReply(cursor.pos(), formatter);
                break;
            case "return":
                formatReturn(cursor.pos(), formatter);
                break;
            case "skip_statement":
                formatter.semicolon();
                break;
            case "unary_expression":
                formatUnaryExpression(cursor, formatter);
                break;
            case "variable":
                formatVariable(cursor.pos(), formatter);
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format ifs statement child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatIllegal(cursor: Grammar.CursorPosition<Grammar.illegal_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "illegal":
                formatter.keyword("illegal");
                break;
            case ";":
                formatter.semicolon();
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.requirePrecedingSpace();
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format illegal child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatImport(cursor: Grammar.CursorPosition<Grammar.import_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "import":
                formatter.keyword(cursor.nodeText);
                break;
            case "file_name":
                formatter.name(cursor.nodeText);
                break;
            case ";":
                formatter.semicolon();
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format import child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatExtern(cursor: Grammar.CursorPosition<Grammar.extern_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "extern":
                formatter.requirePrecedingNewLine();
                formatter.keyword("extern");
                break;
            case "scoped_name":
                formatter.name(cursor.nodeText);
                formatter.space();
                break;
            case "dollars_content":
                formatter.verbatim(cursor.nodeText);
                break;
            case "$":
                formatter.dollar();
                break;
            case ";":
                formatter.semicolon();
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format extern child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatInt(cursor: Grammar.CursorPosition<Grammar.int_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "subint":
                formatter.requirePrecedingNewLine();
                formatter.keyword("subint");
                break;
            case "scoped_name":
                formatCompoundName(cursor.currentNode, formatter);
                break;
            case "{":
                formatter.requirePrecedingSpace();
                formatter.openBrace();
                break;
            case "number":
                formatter.literal(cursor.nodeText);
                break;
            case "..":
                formatter.binaryOperator("..");
                break;
            case "}":
                formatter.requirePrecedingSpace();
                formatter.closeBrace();
                break;
            case ";":
                formatter.semicolon();
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format int child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatInvariant(cursor: Grammar.CursorPosition<Grammar.invariant_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "invariant":
                formatter.requirePrecedingNewLine();
                formatter.keyword("invariant");
                break;
            case "binary_expression":
                formatBinaryExpression(cursor, formatter);
                break;
            case "call":
                formatCall(cursor.pos(), formatter);
                break;
            case "compound_name":
                formatCompoundName(cursor.currentNode, formatter);
                break;
            case "dollars":
                formatDollars(cursor.pos(), formatter);
                break;
            case "group":
                formatGroup(cursor, formatter);
                break;
            case "literal":
                formatter.literal(cursor.nodeText);
                break;
            case "unary_expression":
                formatUnaryExpression(cursor, formatter);
                break;
            case ";":
                formatter.semicolon();
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format reply child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatReply(cursor: Grammar.CursorPosition<Grammar.reply_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "reply":
                formatter.keyword("reply");
                break;
            case "(":
                formatter.openParen();
                break;
            case ")":
                formatter.closeParen();
                break;
            case ".":
                formatter.dot();
                break;
            case ";":
                formatter.semicolon();
                break;
            case "binary_expression":
                formatBinaryExpression(cursor, formatter);
                break;
            case "call":
                formatCall(cursor.pos(), formatter);
                break;
            case "compound_name":
                formatCompoundName(cursor.currentNode, formatter);
                break;
            case "dollars":
                formatDollars(cursor.pos(), formatter);
                break;
            case "group":
                formatGroup(cursor, formatter);
                break;
            case "literal":
                formatter.literal(cursor.nodeText);
                break;
            case "name":
                formatCompoundName(cursor.currentNode, formatter);
                break;
            case "unary_expression":
                formatUnaryExpression(cursor, formatter);
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format reply child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

// Expressions

function formatUnaryExpression(cursor: Grammar.CursorPosition<Grammar.unary_expression_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "!":
            case "-":
                formatter.unaryOperator(cursor.nodeText);
                break;
            case "binary_expression":
                formatBinaryExpression(cursor, formatter);
                break;
            case "call":
                formatCall(cursor.pos(), formatter);
                break;
            case "compound_name":
                formatCompoundName(cursor.currentNode, formatter);
                break;
            case "dollars":
                formatDollars(cursor.pos(), formatter);
                break;
            case "group":
                formatGroup(cursor, formatter);
                break;
            case "literal":
                formatter.literal(cursor.nodeText);
                break;
            case "unary_expression":
                formatUnaryExpression(cursor, formatter);
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format binary expression child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatBinaryExpression(cursor: Grammar.CursorPosition<Grammar.binary_expression_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "!=":
            case "&&":
            case "+":
            case "-":
            case "<":
            case "<=":
            case "==":
            case ">":
            case ">=":
            case "||":
            case "=>":
                formatter.binaryOperator(cursor.nodeText);
                break;
            case "binary_expression":
                formatBinaryExpression(cursor, formatter);
                break;
            case "call":
                formatCall(cursor.pos(), formatter);
                break;
            case "compound_name":
                formatCompoundName(cursor.currentNode, formatter);
                break;
            case "dollars":
                formatDollars(cursor.pos(), formatter);
                break;
            case "group":
                formatGroup(cursor, formatter);
                break;
            case "literal":
                formatter.literal(cursor.nodeText);
                break;
            case "unary_expression":
                formatUnaryExpression(cursor, formatter);
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format binary expression child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatCall(cursor: Grammar.CursorPosition<Grammar.call_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "compound_name":
                formatCompoundName(cursor.currentNode, formatter);
                break;
            case "arguments":
                formatArguments(cursor.pos(), formatter);
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format call child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatArguments(cursor: Grammar.CursorPosition<Grammar.arguments_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "(":
                formatter.openParen();
                break;
            case ")":
                formatter.closeParen();
                break;
            case ",":
                formatter.comma();
                break;
            case "binary_expression":
                formatBinaryExpression(cursor, formatter);
                break;
            case "call":
                formatCall(cursor.pos(), formatter);
                break;
            case "compound_name":
                formatCompoundName(cursor.currentNode, formatter);
                break;
            case "dollars":
                formatDollars(cursor.pos(), formatter);
                break;
            case "group":
                formatGroup(cursor, formatter);
                break;
            case "literal":
                formatter.literal(cursor.nodeText);
                break;
            case "unary_expression":
                formatUnaryExpression(cursor, formatter);
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format arguments child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatCallStatement(cursor: Grammar.CursorPosition<Grammar.call_statement_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    do {
        switch (cursor.nodeType) {
            case "call":
                formatCall(cursor.pos(), formatter);
                break;
            case ";":
                formatter.semicolon();
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format action child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatInterfaceActionStatement(
    cursor: Grammar.CursorPosition<Grammar.interface_action_statement_Node>,
    formatter: Formatter
) {
    cursor.gotoFirstChild();
    formatter.requirePrecedingSpace();
    do {
        switch (cursor.nodeType) {
            case "interface_action":
                formatter.name(cursor.nodeText);
                break;
            case ";":
                formatter.semicolon();
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format action child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatDollars(cursor: Grammar.CursorPosition<Grammar.dollars_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();

    formatter.requirePrecedingSpace();

    do {
        switch (cursor.nodeType) {
            case "dollars_content":
                formatter.verbatim(cursor.nodeText);
                break;
            case "$":
                formatter.dollar();
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format dollars child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatGroup(cursor: Grammar.CursorPosition<Grammar.group_Node>, formatter: Formatter) {
    cursor.gotoFirstChild();
    formatter.requirePrecedingSpace();
    do {
        switch (cursor.nodeType) {
            case "(":
                formatter.openParen();
                break;
            case ")":
                formatter.closeParen();
                break;
            case "binary_expression":
                formatBinaryExpression(cursor, formatter);
                break;
            case "call":
                formatCall(cursor.pos(), formatter);
                break;
            case "compound_name":
                formatCompoundName(cursor.currentNode, formatter);
                break;
            case "dollars":
                formatDollars(cursor.pos(), formatter);
                break;
            case "group":
                formatGroup(cursor, formatter);
                break;
            case "literal":
                formatter.literal(cursor.nodeText);
                break;
            case "unary_expression":
                formatUnaryExpression(cursor, formatter);
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format group child ${cursor}`;
        }
    } while (cursor.gotoNextSibling());
    cursor.gotoParent();
}

function formatCompoundName(
    name:
        | Grammar.end_point_Node
        | Grammar.event_name_Node
        | Grammar.name_Node
        | Grammar.type_name_Node
        | Grammar.var_name_Node
        | Grammar.compound_name_Node
        | Grammar.interface_action_Node
        | Grammar.scoped_name_Node,
    formatter: Formatter
) {
    formatter.name(name.text.replace(/\s/g, ""));
}

function compoundContainsGuards(compound: Grammar.CursorPosition<Grammar.compound_Node>): boolean {
    if (compound.gotoFirstChild()) {
        do {
            if (compound.currentNode.type === "guard") {
                compound.gotoParent();
                return true;
            }
        } while (compound.gotoNextSibling());
        compound.gotoParent();
    }
    return false;
}

const Assure = {
    formatImplementsClause(cursor: Grammar.CursorPosition<Grammar.implements_clause_Node>, formatter: Formatter) {
        cursor.gotoFirstChild();
        do {
            switch (cursor.nodeType) {
                case "implements":
                    formatter.keyword("implements");
                    break;
                case ",":
                    formatter.comma();
                    break;
                case "scoped_name":
                    formatter.requirePrecedingSpace();
                    formatter.name(cursor.nodeText);
                    break;
                // generics
                case "comment":
                    formatComment(cursor.currentNode, formatter);
                    break;
                case "ERROR":
                    formatter.verbatim(cursor.nodeText);
                    break;
                case "whiteline":
                    formatter.whiteline();
                    break;
                default:
                    assertNever(cursor);
                    throw `cannot format implement clause child ${cursor}`;
            }
        } while (cursor.gotoNextSibling());
        cursor.gotoParent();
    },
    formatContract(cursor: Grammar.CursorPosition<Grammar.contract_Node>, formatter: Formatter) {
        cursor.gotoFirstChild();
        do {
            switch (cursor.nodeType) {
                case "contract":
                    formatter.startContract();
                    break;
                case "{":
                    formatter.openScopedBlock();
                    break;
                case "}":
                    formatter.endContract();
                    break;
                case "port":
                    formatPort(cursor.pos(), formatter);
                    break;
                case "name":
                    formatter.name(cursor.nodeText);
                    break;
                case "assure_statement":
                    this.formatAssureStatement(cursor.pos(), formatter);
                    break;
                // generics
                case "comment":
                    formatComment(cursor.currentNode, formatter);
                    break;
                case "ERROR":
                    formatter.verbatim(cursor.nodeText);
                    break;
                case "whiteline":
                    formatter.whiteline();
                    break;
                default:
                    assertNever(cursor);
                    throw `cannot format contract child ${cursor}`;
            }
        } while (cursor.gotoNextSibling());
        cursor.gotoParent();
    },
    formatAssureStatement(cursor: Grammar.CursorPosition<Grammar.assure_statement_Node>, formatter: Formatter) {
        cursor.gotoFirstChild();
        do {
            switch (cursor.nodeType) {
                case "assure":
                    formatter.keyword("assure");
                    break;
                case "name":
                    formatter.name(cursor.nodeText);
                    break;
                case "{":
                    formatter.requirePrecedingSpace();
                    formatter.openBrace();
                    break;
                case "}":
                    formatter.requirePrecedingSpace();
                    formatter.closeBrace();
                    break;
                case "assure_after_statement":
                case "assure_before_statement":
                case "assure_during_statement":
                case "assure_when_statement":
                    this.formatAssureInnerStatement(cursor.pos(), formatter);
                    break;
                case "assure_illegal_statement":
                    this.formatIllegalStatement(cursor.pos(), formatter);
                    break;
                case "assure_on_eventually_statement":
                    this.formatOnEventuallyStatement(cursor.pos(), formatter);
                    break;
                // generics
                case "comment":
                    formatComment(cursor.currentNode, formatter);
                    break;
                case "ERROR":
                    formatter.verbatim(cursor.nodeText);
                    break;
                case "whiteline":
                    formatter.whiteline();
                    break;
                default:
                    assertNever(cursor);
                    throw `cannot format implement clause child ${cursor}`;
            }
        } while (cursor.gotoNextSibling());
        cursor.gotoParent();
    },
    formatAssureInnerStatement(
        cursor:
            | Grammar.CursorPosition<Grammar.assure_after_statement_Node>
            | Grammar.CursorPosition<Grammar.assure_before_statement_Node>
            | Grammar.CursorPosition<Grammar.assure_during_statement_Node>
            | Grammar.CursorPosition<Grammar.assure_when_statement_Node>,
        formatter: Formatter
    ) {
        cursor.gotoFirstChild();
        do {
            switch (cursor.nodeType) {
                case "after":
                    formatter.keyword("after");
                    break;
                case "before":
                    formatter.keyword("before");
                    break;
                case "during":
                    formatter.keyword("during");
                    break;
                case "when":
                    formatter.keyword("when");
                    break;
                case "(":
                    formatter.openParen();
                    break;
                case ")":
                    formatter.closeParen();
                    break;
                case "{":
                    formatter.requirePrecedingSpace();
                    formatter.openBrace();
                    break;
                case "}":
                    formatter.requirePrecedingSpace();
                    formatter.closeBrace();
                    break;
                case ",":
                    formatter.comma();
                    break;
                case "assure_illegal_statement":
                    this.formatIllegalStatement(cursor.pos(), formatter);
                    break;
                case "assure_on_eventually_statement":
                    this.formatOnEventuallyStatement(cursor.pos(), formatter);
                    break;
                case "binary_expression":
                case "call":
                case "compound_name":
                case "dollars":
                case "group":
                case "literal":
                case "unary_expression":
                    this.formatAssureExpression(cursor, formatter);
                    break;
                // generics
                case "comment":
                    formatComment(cursor.currentNode, formatter);
                    break;
                case "ERROR":
                    formatter.verbatim(cursor.nodeText);
                    break;
                case "whiteline":
                    formatter.whiteline();
                    break;
                default:
                    assertNever(cursor);
                    throw `cannot format implement clause child ${cursor}`;
            }
        } while (cursor.gotoNextSibling());
        cursor.gotoParent();
    },
    formatIllegalStatement(
        cursor: Grammar.CursorPosition<Grammar.assure_illegal_statement_Node>,
        formatter: Formatter
    ) {
        cursor.gotoFirstChild();
        do {
            switch (cursor.nodeType) {
                case "illegal":
                    formatter.keyword("illegal");
                    break;
                case "assure_call_expression":
                case "assure_group":
                case "binary_assure_expression":
                case "binary_expression":
                case "call":
                case "compound_name":
                case "dollars":
                case "group":
                case "literal":
                case "unary_expression":
                    this.formatAssureExpression(cursor, formatter);
                    break;
                // generics
                case "comment":
                    formatComment(cursor.currentNode, formatter);
                    break;
                case "ERROR":
                    formatter.verbatim(cursor.nodeText);
                    break;
                case "whiteline":
                    formatter.whiteline();
                    break;
                default:
                    assertNever(cursor);
                    throw `cannot format implement clause child ${cursor}`;
            }
        } while (cursor.gotoNextSibling());
        cursor.gotoParent();
    },
    formatOnEventuallyStatement(
        cursor: Grammar.CursorPosition<Grammar.assure_on_eventually_statement_Node>,
        formatter: Formatter
    ) {
        cursor.gotoFirstChild();
        do {
            switch (cursor.nodeType) {
                case "on":
                    formatter.keyword("on");
                    break;
                case "eventually":
                    formatter.keyword("eventually");
                    formatter.requirePrecedingSpace();
                    break;
                case "assure_call_expression":
                case "assure_group":
                case "binary_assure_expression":
                case "binary_expression":
                case "call":
                case "compound_name":
                case "dollars":
                case "group":
                case "literal":
                case "unary_expression":
                    this.formatAssureExpression(cursor, formatter);
                    break;
                // generics
                case "comment":
                    formatComment(cursor.currentNode, formatter);
                    break;
                case "ERROR":
                    formatter.verbatim(cursor.nodeText);
                    break;
                case "whiteline":
                    formatter.whiteline();
                    break;
                default:
                    assertNever(cursor);
                    throw `cannot format implement clause child ${cursor}`;
            }
        } while (cursor.gotoNextSibling());
        cursor.gotoParent();
    },
    formatAssureExpression(cursor: Grammar.CursorPosition<Grammar._assure_expression_Node>, formatter: Formatter) {
        switch (cursor.nodeType) {
            case "assure_call_expression":
                this.formatCallExpression(cursor.pos(), formatter);
                break;
            case "assure_group":
                this.formatGroup(cursor.pos(), formatter);
                break;
            case "binary_assure_expression":
                this.formatBinaryExpression(cursor.pos(), formatter);
                break;
            case "binary_expression":
                formatBinaryExpression(cursor, formatter);
                break;
            case "call":
                formatCall(cursor.pos(), formatter);
                break;
            case "compound_name":
                formatCompoundName(cursor.currentNode, formatter);
                break;
            case "dollars":
                formatDollars(cursor.pos(), formatter);
                break;
            case "group":
                formatGroup(cursor, formatter);
                break;
            case "literal":
                formatter.literal(cursor.nodeText);
                break;
            case "unary_expression":
                formatUnaryExpression(cursor, formatter);
                break;
            // generics
            case "comment":
                formatComment(cursor.currentNode, formatter);
                break;
            case "ERROR":
                formatter.verbatim(cursor.nodeText);
                break;
            case "whiteline":
                formatter.whiteline();
                break;
            default:
                assertNever(cursor);
                throw `cannot format implement clause child ${cursor}`;
        }
    },
    formatBinaryExpression(
        cursor: Grammar.CursorPosition<Grammar.binary_assure_expression_Node>,
        formatter: Formatter
    ) {
        cursor.gotoFirstChild();
        do {
            switch (cursor.nodeType) {
                case "and":
                    formatter.keyword("and");
                    break;
                case "or":
                    formatter.keyword("or");
                    break;
                case "assure_call_expression":
                case "assure_group":
                case "binary_assure_expression":
                case "binary_expression":
                case "call":
                case "compound_name":
                case "dollars":
                case "group":
                case "literal":
                case "unary_expression":
                    this.formatAssureExpression(cursor, formatter);
                    break;
                // generics
                case "comment":
                    formatComment(cursor.currentNode, formatter);
                    break;
                case "ERROR":
                    formatter.verbatim(cursor.nodeText);
                    break;
                case "whiteline":
                    formatter.whiteline();
                    break;
                default:
                    assertNever(cursor);
                    throw `cannot format implement clause child ${cursor}`;
            }
        } while (cursor.gotoNextSibling());
        cursor.gotoParent();
    },
    formatCallExpression(cursor: Grammar.CursorPosition<Grammar.assure_call_expression_Node>, formatter: Formatter) {
        cursor.gotoFirstChild();
        do {
            switch (cursor.nodeType) {
                case "->":
                    formatter.binaryOperator("->");
                    break;
                case "binary_expression":
                case "call":
                case "compound_name":
                case "dollars":
                case "group":
                case "literal":
                case "unary_expression":
                    this.formatAssureExpression(cursor, formatter);
                    break;
                // generics
                case "comment":
                    formatComment(cursor.currentNode, formatter);
                    break;
                case "ERROR":
                    formatter.verbatim(cursor.nodeText);
                    break;
                case "whiteline":
                    formatter.whiteline();
                    break;
                default:
                    assertNever(cursor);
                    throw `cannot format implement clause child ${cursor}`;
            }
        } while (cursor.gotoNextSibling());
        cursor.gotoParent();
    },
    formatGroup(cursor: Grammar.CursorPosition<Grammar.assure_group_Node>, formatter: Formatter) {
        cursor.gotoFirstChild();
        do {
            switch (cursor.nodeType) {
                case "(":
                    formatter.openParen();
                    break;
                case ")":
                    formatter.closeParen();
                    break;
                case "assure_call_expression":
                case "assure_group":
                case "binary_assure_expression":
                case "binary_expression":
                case "call":
                case "compound_name":
                case "dollars":
                case "group":
                case "literal":
                case "unary_expression":
                    this.formatAssureExpression(cursor, formatter);
                    break;
                // generics
                case "comment":
                    formatComment(cursor.currentNode, formatter);
                    break;
                case "ERROR":
                    formatter.verbatim(cursor.nodeText);
                    break;
                case "whiteline":
                    formatter.whiteline();
                    break;
                default:
                    assertNever(cursor);
                    throw `cannot format implement clause child ${cursor}`;
            }
        } while (cursor.gotoNextSibling());
        cursor.gotoParent();
    },
};
